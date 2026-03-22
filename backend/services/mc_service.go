package services

import (
	"bufio"
	"fmt"
	"io"
	"os"
	"os/exec"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/panel/core/database"
	"github.com/panel/core/models"
)

const maxLogLines = 500

type MCLogSub struct {
	ID string
	Ch chan string
}

type mcProcess struct {
	cmd     *exec.Cmd
	stdin   io.WriteCloser
	lines   []string
	mu      sync.Mutex
	subs    map[string]*MCLogSub
	players map[string]struct{}
}

var (
	mcMu      sync.RWMutex
	mcProcs   = make(map[uint]*mcProcess)
	serverDir = "/root/panel/servers"
)

func MCServerDir(id uint) string {
	return fmt.Sprintf("%s/%d", serverDir, id)
}

func getMCProc(id uint) *mcProcess {
	mcMu.RLock()
	defer mcMu.RUnlock()
	return mcProcs[id]
}

func MCGetStatus(id uint) string {
	proc := getMCProc(id)
	if proc == nil {
		return "stopped"
	}
	proc.mu.Lock()
	defer proc.mu.Unlock()
	// Check if process exited
	if proc.cmd.ProcessState != nil && proc.cmd.ProcessState.Exited() {
		return "stopped"
	}
	// Read status from DB
	var srv models.MCServer
	if err := database.DB.First(&srv, id).Error; err != nil {
		return "stopped"
	}
	return srv.Status
}

func MCGetPlayers(id uint) []string {
	proc := getMCProc(id)
	if proc == nil {
		return []string{}
	}
	proc.mu.Lock()
	defer proc.mu.Unlock()
	result := make([]string, 0, len(proc.players))
	for p := range proc.players {
		result = append(result, p)
	}
	return result
}

func MCGetLines(id uint) []string {
	proc := getMCProc(id)
	if proc == nil {
		return []string{}
	}
	proc.mu.Lock()
	defer proc.mu.Unlock()
	cp := make([]string, len(proc.lines))
	copy(cp, proc.lines)
	return cp
}

// globalSubs holds subscribers for servers that are not currently running (or for cleanup)
var (
	globalSubsMu sync.Mutex
	globalSubs   = make(map[string]*MCLogSub)
)

func MCSubscribe(id uint) *MCLogSub {
	sub := &MCLogSub{
		ID: uuid.NewString(),
		Ch: make(chan string, 256),
	}
	proc := getMCProc(id)
	if proc == nil {
		// Register in global map so we can close the channel on unsubscribe
		globalSubsMu.Lock()
		globalSubs[sub.ID] = sub
		globalSubsMu.Unlock()
		return sub
	}
	proc.mu.Lock()
	proc.subs[sub.ID] = sub
	proc.mu.Unlock()
	return sub
}

func MCUnsubscribe(id uint, subID string) {
	// Try global subs first (server not running case)
	globalSubsMu.Lock()
	if sub, ok := globalSubs[subID]; ok {
		delete(globalSubs, subID)
		globalSubsMu.Unlock()
		close(sub.Ch)
		return
	}
	globalSubsMu.Unlock()

	proc := getMCProc(id)
	if proc == nil {
		return
	}
	proc.mu.Lock()
	if sub, ok := proc.subs[subID]; ok {
		delete(proc.subs, subID)
		close(sub.Ch)
	}
	proc.mu.Unlock()
}

func setStatus(id uint, status string) {
	database.DB.Model(&models.MCServer{}).Where("id = ?", id).Update("status", status)
}

func MCStartServer(server *models.MCServer) error {
	mcMu.Lock()
	if _, exists := mcProcs[server.ID]; exists {
		mcMu.Unlock()
		return fmt.Errorf("server already running")
	}
	mcMu.Unlock()

	dir := MCServerDir(server.ID)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return err
	}

	// Write eula.txt
	eulaPath := dir + "/eula.txt"
	if err := os.WriteFile(eulaPath, []byte("eula=true\n"), 0644); err != nil {
		return err
	}

	mem := server.MemoryMB
	if mem <= 0 {
		mem = 1024
	}

	javaBin := javaPath(server.JavaVersion)

	cmd := exec.Command(javaBin,
		fmt.Sprintf("-Xmx%dM", mem),
		"-Xms512M",
		"-jar", "server.jar",
		"nogui",
	)
	cmd.Dir = dir

	stdin, err := cmd.StdinPipe()
	if err != nil {
		return err
	}

	stdout, err := cmd.StdoutPipe()
	if err != nil {
		stdin.Close()
		return err
	}
	cmd.Stderr = cmd.Stdout

	if err := cmd.Start(); err != nil {
		stdin.Close()
		stdout.Close()
		return err
	}

	proc := &mcProcess{
		cmd:     cmd,
		stdin:   stdin,
		lines:   make([]string, 0, maxLogLines),
		subs:    make(map[string]*MCLogSub),
		players: make(map[string]struct{}),
	}

	mcMu.Lock()
	mcProcs[server.ID] = proc
	mcMu.Unlock()

	setStatus(server.ID, "starting")

	// Read output
	go func() {
		scanner := bufio.NewScanner(stdout)
		serverID := server.ID
		for scanner.Scan() {
			line := scanner.Text()
			proc.mu.Lock()
			// Append line
			proc.lines = append(proc.lines, line)
			if len(proc.lines) > maxLogLines {
				proc.lines = proc.lines[len(proc.lines)-maxLogLines:]
			}
			// Broadcast to subs
			for _, sub := range proc.subs {
				select {
				case sub.Ch <- line:
				default:
				}
			}
			// Parse status
			if strings.Contains(line, "Done (") {
				proc.mu.Unlock()
				setStatus(serverID, "running")
				continue
			}
			// Parse player joins/leaves
			if strings.Contains(line, "joined the game") {
				parts := strings.Fields(line)
				// Look for player name before "joined"
				for i, p := range parts {
					if p == "joined" && i > 0 {
						name := parts[i-1]
						proc.players[name] = struct{}{}
						break
					}
				}
			} else if strings.Contains(line, "left the game") {
				parts := strings.Fields(line)
				for i, p := range parts {
					if p == "left" && i > 0 {
						name := parts[i-1]
						delete(proc.players, name)
						break
					}
				}
			}
			proc.mu.Unlock()
		}
		// Process ended
		_ = cmd.Wait()
		setStatus(serverID, "stopped")

		mcMu.Lock()
		delete(mcProcs, serverID)
		mcMu.Unlock()
	}()

	return nil
}

func MCStopServer(id uint) error {
	proc := getMCProc(id)
	if proc == nil {
		return fmt.Errorf("server not running")
	}
	setStatus(id, "stopping")
	_, err := fmt.Fprintf(proc.stdin, "stop\n")
	if err != nil {
		return err
	}
	// Force kill after 30s
	go func() {
		time.Sleep(30 * time.Second)
		if p := getMCProc(id); p != nil {
			_ = p.cmd.Process.Kill()
		}
	}()
	return nil
}

func MCKillServer(id uint) error {
	proc := getMCProc(id)
	if proc == nil {
		return fmt.Errorf("server not running")
	}
	setStatus(id, "stopping")
	return proc.cmd.Process.Kill()
}

func MCSendCommand(id uint, cmd string) error {
	proc := getMCProc(id)
	if proc == nil {
		return fmt.Errorf("server not running")
	}
	_, err := fmt.Fprintf(proc.stdin, "%s\n", cmd)
	return err
}

func MCResetStatus() {
	database.DB.Model(&models.MCServer{}).Where("1 = 1").Update("status", "stopped")
}

func javaPath(version string) string {
	paths := map[string]string{
		"8":  "/usr/lib/jvm/java-8-openjdk-amd64/bin/java",
		"11": "/usr/lib/jvm/java-11-openjdk-amd64/bin/java",
		"17": "/usr/lib/jvm/java-17-openjdk-amd64/bin/java",
		"21": "/usr/lib/jvm/java-21-openjdk-amd64/bin/java",
	}
	if p, ok := paths[version]; ok {
		return p
	}
	return "java" // sistem varsayılanı
}
