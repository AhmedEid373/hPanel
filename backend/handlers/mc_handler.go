package handlers

import (
	"archive/zip"
	"bufio"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	wscontrib "github.com/gofiber/contrib/websocket"
	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/database"
	"github.com/panel/core/models"
	"github.com/panel/core/services"
	"github.com/panel/core/utils"
)

func parseServerID(c *fiber.Ctx) (uint, error) {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil {
		return 0, err
	}
	return uint(id), nil
}

// MCListServers lists all MC servers with live status injected
func MCListServers(c *fiber.Ctx) error {
	var servers []models.MCServer
	if err := database.DB.Find(&servers).Error; err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	for i := range servers {
		servers[i].Status = services.MCGetStatus(servers[i].ID)
	}
	return utils.SendSuccess(c, servers)
}

// MCCreateServer creates a new MC server record and directories
func MCCreateServer(c *fiber.Ctx) error {
	var body struct {
		Name        string `json:"name"`
		Version     string `json:"version"`
		Type        string `json:"type"`
		Port        int    `json:"port"`
		MemoryMB    int    `json:"memory_mb"`
		MOTD        string `json:"motd"`
		MaxPlayers  int    `json:"max_players"`
		JavaVersion string `json:"java_version"`
	}
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	if body.Name == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "name is required")
	}
	if body.Port == 0 {
		body.Port = 25565
	}
	if body.MemoryMB == 0 {
		body.MemoryMB = 1024
	}
	if body.MaxPlayers == 0 {
		body.MaxPlayers = 20
	}

	if body.JavaVersion == "" {
		body.JavaVersion = "21"
	}

	server := models.MCServer{
		Name:        body.Name,
		Version:     body.Version,
		Type:        body.Type,
		Port:        body.Port,
		MemoryMB:    body.MemoryMB,
		MOTD:        body.MOTD,
		MaxPlayers:  body.MaxPlayers,
		JavaVersion: body.JavaVersion,
		Status:      "stopped",
	}
	if err := database.DB.Create(&server).Error; err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	// Create directories
	dir := services.MCServerDir(server.ID)
	for _, sub := range []string{dir, dir + "/plugins", dir + "/backups"} {
		if err := os.MkdirAll(sub, 0755); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	}

	return utils.SendSuccess(c, server)
}

// MCGetServer returns a single server by id
func MCGetServer(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	var server models.MCServer
	if err := database.DB.First(&server, id).Error; err != nil {
		return utils.SendError(c, fiber.StatusNotFound, "server not found")
	}
	server.Status = services.MCGetStatus(id)
	return utils.SendSuccess(c, server)
}

// MCUpdateServer updates non-critical fields
func MCUpdateServer(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	var server models.MCServer
	if err := database.DB.First(&server, id).Error; err != nil {
		return utils.SendError(c, fiber.StatusNotFound, "server not found")
	}

	var body struct {
		MemoryMB   *int    `json:"memory_mb"`
		Port       *int    `json:"port"`
		MOTD       *string `json:"motd"`
		MaxPlayers *int    `json:"max_players"`
	}
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}

	if body.MemoryMB != nil {
		server.MemoryMB = *body.MemoryMB
	}
	if body.Port != nil {
		server.Port = *body.Port
	}
	if body.MOTD != nil {
		server.MOTD = *body.MOTD
	}
	if body.MaxPlayers != nil {
		server.MaxPlayers = *body.MaxPlayers
	}

	if err := database.DB.Save(&server).Error; err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	server.Status = services.MCGetStatus(id)
	return utils.SendSuccess(c, server)
}

// MCDeleteServer deletes a server (only if stopped)
func MCDeleteServer(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	status := services.MCGetStatus(id)
	if status != "stopped" {
		return utils.SendError(c, fiber.StatusBadRequest, "server must be stopped before deleting")
	}
	var server models.MCServer
	if err := database.DB.First(&server, id).Error; err != nil {
		return utils.SendError(c, fiber.StatusNotFound, "server not found")
	}
	if err := database.DB.Delete(&server).Error; err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	dir := services.MCServerDir(id)
	_ = os.RemoveAll(dir)
	return utils.SendSuccess(c, fiber.Map{"deleted": true})
}

// MCServerAction handles start/stop/restart/kill actions
func MCServerAction(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	action := c.Params("action")

	var server models.MCServer
	if err := database.DB.First(&server, id).Error; err != nil {
		return utils.SendError(c, fiber.StatusNotFound, "server not found")
	}

	switch action {
	case "start":
		if err := services.MCStartServer(&server); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	case "stop":
		if err := services.MCStopServer(id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	case "restart":
		_ = services.MCStopServer(id)
		time.Sleep(3 * time.Second)
		if err := services.MCStartServer(&server); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	case "kill":
		if err := services.MCKillServer(id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	default:
		return utils.SendError(c, fiber.StatusBadRequest, "unknown action: "+action)
	}
	return utils.SendSuccess(c, fiber.Map{"action": action})
}

// MCSendCommandHTTP sends a command to a running server
func MCSendCommandHTTP(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	var body struct {
		Command string `json:"command"`
	}
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	if err := services.MCSendCommand(id, body.Command); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"sent": true})
}

// MCUploadJar uploads server.jar
func MCUploadJar(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	file, err := c.FormFile("jar")
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "missing jar file")
	}
	if !strings.HasSuffix(strings.ToLower(file.Filename), ".jar") {
		return utils.SendError(c, fiber.StatusBadRequest, "file must end in .jar")
	}
	dst := services.MCServerDir(id) + "/server.jar"
	if err := c.SaveFile(file, dst); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"uploaded": true})
}

// MCDownloadJar downloads a jar from a URL in the background
func MCDownloadJar(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	var body struct {
		URL string `json:"url"`
	}
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	if body.URL == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "url is required")
	}
	dst := services.MCServerDir(id) + "/server.jar"
	go func() {
		resp, err := http.Get(body.URL)
		if err != nil {
			return
		}
		defer resp.Body.Close()
		f, err := os.Create(dst)
		if err != nil {
			return
		}
		defer f.Close()
		_, _ = io.Copy(f, resp.Body)
	}()
	return utils.SendSuccess(c, fiber.Map{"downloading": true})
}

// MCListPlugins lists .jar files in plugins/
func MCListPlugins(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	dir := services.MCServerDir(id) + "/plugins"
	entries, err := os.ReadDir(dir)
	if err != nil {
		if os.IsNotExist(err) {
			return utils.SendSuccess(c, []interface{}{})
		}
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	type PluginInfo struct {
		Name string `json:"name"`
		Size int64  `json:"size"`
	}
	var plugins []PluginInfo
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(strings.ToLower(e.Name()), ".jar") {
			info, _ := e.Info()
			var size int64
			if info != nil {
				size = info.Size()
			}
			plugins = append(plugins, PluginInfo{Name: e.Name(), Size: size})
		}
	}
	if plugins == nil {
		plugins = []PluginInfo{}
	}
	return utils.SendSuccess(c, plugins)
}

// MCUploadPlugin uploads a plugin jar
func MCUploadPlugin(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	file, err := c.FormFile("plugin")
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "missing plugin file")
	}
	if !strings.HasSuffix(strings.ToLower(file.Filename), ".jar") {
		return utils.SendError(c, fiber.StatusBadRequest, "file must end in .jar")
	}
	dst := services.MCServerDir(id) + "/plugins/" + filepath.Base(file.Filename)
	if err := c.SaveFile(file, dst); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"uploaded": true})
}

// MCDeletePlugin deletes a plugin by name
func MCDeletePlugin(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	name := filepath.Base(c.Params("name"))
	path := services.MCServerDir(id) + "/plugins/" + name
	if err := os.Remove(path); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"deleted": true})
}

// MCListBackups lists .zip files in backups/
func MCListBackups(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	dir := services.MCServerDir(id) + "/backups"
	entries, err := os.ReadDir(dir)
	if err != nil {
		if os.IsNotExist(err) {
			return utils.SendSuccess(c, []interface{}{})
		}
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	type BackupInfo struct {
		Name      string    `json:"name"`
		Size      int64     `json:"size"`
		CreatedAt time.Time `json:"created_at"`
	}
	var backups []BackupInfo
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(strings.ToLower(e.Name()), ".zip") {
			info, _ := e.Info()
			var size int64
			var modTime time.Time
			if info != nil {
				size = info.Size()
				modTime = info.ModTime()
			}
			backups = append(backups, BackupInfo{Name: e.Name(), Size: size, CreatedAt: modTime})
		}
	}
	if backups == nil {
		backups = []BackupInfo{}
	}
	return utils.SendSuccess(c, backups)
}

// MCCreateBackup creates a zip backup of the server directory
func MCCreateBackup(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	dir := services.MCServerDir(id)
	backupName := fmt.Sprintf("backup_%s.zip", time.Now().Format("20060102_150405"))
	dst := dir + "/backups/" + backupName
	go func() {
		_ = zipDir(dir, dst, []string{"backups", "logs", "crash-reports"})
	}()
	return utils.SendSuccess(c, fiber.Map{"backup": backupName, "creating": true})
}

// MCDownloadBackup downloads a backup file
func MCDownloadBackup(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	name := filepath.Base(c.Params("name"))
	path := services.MCServerDir(id) + "/backups/" + name
	return c.Download(path, name)
}

// MCDeleteBackup deletes a backup file
func MCDeleteBackup(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	name := filepath.Base(c.Params("name"))
	path := services.MCServerDir(id) + "/backups/" + name
	if err := os.Remove(path); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"deleted": true})
}

// MCGetProperties reads server.properties
func MCGetProperties(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	path := services.MCServerDir(id) + "/server.properties"
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return utils.SendSuccess(c, fiber.Map{"raw": "", "props": fiber.Map{}})
		}
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	raw := string(data)
	props := make(map[string]string)
	scanner := bufio.NewScanner(strings.NewReader(raw))
	for scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "#") || line == "" {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) == 2 {
			props[strings.TrimSpace(parts[0])] = strings.TrimSpace(parts[1])
		}
	}
	return utils.SendSuccess(c, fiber.Map{"raw": raw, "props": props})
}

// MCUpdateProperties writes server.properties
func MCUpdateProperties(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	var body struct {
		Raw string `json:"raw"`
	}
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	path := services.MCServerDir(id) + "/server.properties"
	if err := os.WriteFile(path, []byte(body.Raw), 0644); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"saved": true})
}

// MCGetPlayersHTTP returns online players list
func MCGetPlayersHTTP(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	players := services.MCGetPlayers(id)
	return utils.SendSuccess(c, players)
}

// MCConsoleWS handles WebSocket console connections
func MCConsoleWS(c *wscontrib.Conn) {
	idStr := c.Params("id")
	idU64, err := strconv.ParseUint(idStr, 10, 64)
	if err != nil {
		_ = c.WriteMessage(wscontrib.TextMessage, []byte("invalid server id"))
		return
	}
	id := uint(idU64)

	// Send buffered lines
	lines := services.MCGetLines(id)
	for _, line := range lines {
		if err := c.WriteMessage(wscontrib.TextMessage, []byte(line)); err != nil {
			return
		}
	}

	sub := services.MCSubscribe(id)
	defer services.MCUnsubscribe(id, sub.ID)

	done := make(chan struct{})

	// Write goroutine: send new log lines to client
	go func() {
		defer close(done)
		for line := range sub.Ch {
			if err := c.WriteMessage(wscontrib.TextMessage, []byte(line)); err != nil {
				return
			}
		}
	}()

	// Read goroutine: receive commands from client
	for {
		_, msg, err := c.ReadMessage()
		if err != nil {
			break
		}
		cmd := strings.TrimSpace(string(msg))
		if cmd != "" {
			_ = services.MCSendCommand(id, cmd)
		}
	}

	// Wait for write goroutine
	select {
	case <-done:
	default:
	}
}

// zipDir zips srcDir to dst, skipping directories in skip list
func zipDir(srcDir, dst string, skip []string) error {
	f, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer f.Close()

	w := zip.NewWriter(f)
	defer w.Close()

	skipSet := make(map[string]bool)
	for _, s := range skip {
		skipSet[s] = true
	}

	return filepath.Walk(srcDir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return nil
		}
		if path == dst {
			return nil
		}
		// Compute relative path
		rel, err := filepath.Rel(srcDir, path)
		if err != nil {
			return nil
		}
		// Check skip list (first component)
		parts := strings.SplitN(rel, string(filepath.Separator), 2)
		if len(parts) > 0 && skipSet[parts[0]] {
			if info.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		if info.IsDir() {
			return nil
		}
		fw, err := w.Create(rel)
		if err != nil {
			return nil
		}
		src, err := os.Open(path)
		if err != nil {
			return nil
		}
		defer src.Close()
		_, _ = io.Copy(fw, src)
		return nil
	})
}

// MCUploadWorld accepts a zip file and extracts it into the server directory as the world folder
func MCUploadWorld(c *fiber.Ctx) error {
	id, err := parseServerID(c)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "geçersiz id")
	}

	file, err := c.FormFile("world")
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "dosya gerekli (alan adı: world)")
	}
	if !strings.HasSuffix(file.Filename, ".zip") {
		return utils.SendError(c, fiber.StatusBadRequest, "sadece .zip dosyası kabul edilir")
	}

	// Save temp file
	tmp := fmt.Sprintf("/tmp/world_upload_%d.zip", id)
	if err := c.SaveFile(file, tmp); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "dosya kaydedilemedi")
	}
	defer os.Remove(tmp)

	serverDir := services.MCServerDir(id)

	// Extract zip
	if err := extractWorldZip(tmp, serverDir); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "zip açılamadı: "+err.Error())
	}

	return utils.SendSuccess(c, fiber.Map{"message": "dünya başarıyla yüklendi"})
}

func extractWorldZip(zipPath, destDir string) error {
	r, err := zip.OpenReader(zipPath)
	if err != nil {
		return err
	}
	defer r.Close()

	for _, f := range r.File {
		// Güvenlik: path traversal engelle
		name := filepath.Clean(f.Name)
		if strings.HasPrefix(name, "..") {
			continue
		}

		target := filepath.Join(destDir, name)

		if f.FileInfo().IsDir() {
			os.MkdirAll(target, 0755)
			continue
		}

		os.MkdirAll(filepath.Dir(target), 0755)

		dst, err := os.Create(target)
		if err != nil {
			return err
		}
		src, err := f.Open()
		if err != nil {
			dst.Close()
			return err
		}
		_, err = io.Copy(dst, src)
		src.Close()
		dst.Close()
		if err != nil {
			return err
		}
	}
	return nil
}
