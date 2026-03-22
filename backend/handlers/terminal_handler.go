package handlers

import (
	"fmt"
	"os"
	"os/exec"
	"syscall"
	"unsafe"

	"github.com/creack/pty"
	wslib "github.com/gofiber/contrib/websocket"
)

type windowSize struct {
	Rows uint16
	Cols uint16
}

func TerminalHandler(c *wslib.Conn) {
	shell := os.Getenv("SHELL")
	if shell == "" {
		shell = "/bin/bash"
	}

	cmd := exec.Command(shell)
	cmd.Env = append(os.Environ(),
		"TERM=xterm-256color",
		"COLORTERM=truecolor",
	)

	ptmx, err := pty.Start(cmd)
	if err != nil {
		c.WriteMessage(wslib.TextMessage, []byte("PTY error: "+err.Error()))
		return
	}
	defer func() {
		ptmx.Close()
		cmd.Process.Kill()
	}()

	// Read PTY output → WebSocket
	go func() {
		buf := make([]byte, 4096)
		for {
			n, err := ptmx.Read(buf)
			if n > 0 {
				if err := c.WriteMessage(wslib.BinaryMessage, buf[:n]); err != nil {
					return
				}
			}
			if err != nil {
				return
			}
		}
	}()

	// Read WebSocket → PTY input
	for {
		msgType, msg, err := c.ReadMessage()
		if err != nil {
			return
		}

		if msgType == wslib.TextMessage && len(msg) > 10 {
			// Resize message: "resize:80:24"
			if len(msg) > 7 && string(msg[:7]) == "resize:" {
				var cols, rows uint16
				fmt.Sscanf(string(msg[7:]), "%d:%d", &cols, &rows)
				ws := windowSize{Rows: rows, Cols: cols}
				syscall.Syscall(syscall.SYS_IOCTL, ptmx.Fd(),
					syscall.TIOCSWINSZ, uintptr(unsafe.Pointer(&ws)))
				continue
			}
		}
		ptmx.Write(msg)
	}
}
