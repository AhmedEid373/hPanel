package handlers

import (
	"encoding/base64"
	"fmt"
	"io"
	"mime"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

const rootAllowed = "/"

// forbiddenPaths: bu yollar ve altındaki dosyalar read/write/delete'ten korunur.
var forbiddenPaths = []string{
	"/root/panel/backend/.env",
	"/root/panel/backend/panel.db",
	"/root/.ssh",
	"/etc/shadow",
	"/etc/gshadow",
	"/etc/ssl/private",
	"/root/panel/backend/panel", // binary itself
}

func isForbiddenPath(path string) bool {
	clean := filepath.Clean(path)
	for _, f := range forbiddenPaths {
		if clean == f || strings.HasPrefix(clean, f+"/") {
			return true
		}
	}
	return false
}

type FileEntry struct {
	Name        string    `json:"name"`
	Path        string    `json:"path"`
	IsDir       bool      `json:"is_dir"`
	Size        int64     `json:"size"`
	SizeHuman   string    `json:"size_human"`
	Mode        string    `json:"mode"`
	ModifiedAt  time.Time `json:"modified_at"`
	Extension   string    `json:"extension"`
	IsSymlink   bool      `json:"is_symlink"`
}

func sanitizePath(raw string) (string, error) {
	if raw == "" {
		raw = "/"
	}
	clean := filepath.Clean("/" + strings.TrimPrefix(raw, "/"))
	return clean, nil
}

func sanitizePathSafe(raw string) (string, error) {
	clean, err := sanitizePath(raw)
	if err != nil {
		return "", err
	}
	if isForbiddenPath(clean) {
		return "", fmt.Errorf("bu yola erişim yasak")
	}
	return clean, nil
}

func humanSize(b int64) string {
	if b < 1024 {
		return fmt.Sprintf("%d B", b)
	} else if b < 1024*1024 {
		return fmt.Sprintf("%.1f KB", float64(b)/1024)
	} else if b < 1024*1024*1024 {
		return fmt.Sprintf("%.1f MB", float64(b)/1024/1024)
	}
	return fmt.Sprintf("%.2f GB", float64(b)/1024/1024/1024)
}

func FilesList(c *fiber.Ctx) error {
	path, err := sanitizePath(c.Query("path", "/"))
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid path")
	}

	entries, err := os.ReadDir(path)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}

	files := make([]FileEntry, 0, len(entries))
	for _, e := range entries {
		info, err := e.Info()
		if err != nil {
			continue
		}
		ext := strings.ToLower(filepath.Ext(e.Name()))
		entry := FileEntry{
			Name:       e.Name(),
			Path:       filepath.Join(path, e.Name()),
			IsDir:      e.IsDir(),
			Size:       info.Size(),
			SizeHuman:  humanSize(info.Size()),
			Mode:       info.Mode().String(),
			ModifiedAt: info.ModTime(),
			Extension:  ext,
			IsSymlink:  e.Type()&os.ModeSymlink != 0,
		}
		files = append(files, entry)
	}

	// Dirs first, then files, alphabetical
	sort.Slice(files, func(i, j int) bool {
		if files[i].IsDir != files[j].IsDir {
			return files[i].IsDir
		}
		return strings.ToLower(files[i].Name) < strings.ToLower(files[j].Name)
	})

	return utils.SendSuccess(c, fiber.Map{
		"path":    path,
		"entries": files,
		"parent":  filepath.Dir(path),
	})
}

func FilesRead(c *fiber.Ctx) error {
	path, err := sanitizePath(c.Query("path"))
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid path")
	}

	info, err := os.Stat(path)
	if err != nil {
		return utils.SendError(c, fiber.StatusNotFound, "file not found")
	}
	if info.IsDir() {
		return utils.SendError(c, fiber.StatusBadRequest, "path is a directory")
	}
	if info.Size() > 5*1024*1024 { // 5MB limit for editor
		return utils.SendError(c, fiber.StatusBadRequest, "file too large for editor (max 5MB)")
	}

	data, err := os.ReadFile(path)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	// Detect if binary
	isBinary := false
	for _, b := range data[:min(len(data), 512)] {
		if b == 0 {
			isBinary = true
			break
		}
	}

	if isBinary {
		return utils.SendSuccess(c, fiber.Map{
			"path":      path,
			"is_binary": true,
			"size":      info.Size(),
			"content":   base64.StdEncoding.EncodeToString(data),
		})
	}

	return utils.SendSuccess(c, fiber.Map{
		"path":      path,
		"is_binary": false,
		"size":      info.Size(),
		"content":   string(data),
	})
}

func FilesWrite(c *fiber.Ctx) error {
	var body struct {
		Path    string `json:"path"`
		Content string `json:"content"`
	}
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid request")
	}
	path, err := sanitizePathSafe(body.Path)
	if err != nil {
		return utils.SendError(c, fiber.StatusForbidden, err.Error())
	}
	if err := os.WriteFile(path, []byte(body.Content), 0644); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "saved"})
}

func FilesMkdir(c *fiber.Ctx) error {
	var body struct{ Path string `json:"path"` }
	c.BodyParser(&body)
	path, err := sanitizePathSafe(body.Path)
	if err != nil {
		return utils.SendError(c, fiber.StatusForbidden, err.Error())
	}
	if err := os.MkdirAll(path, 0755); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "created"})
}

func FilesDelete(c *fiber.Ctx) error {
	path, err := sanitizePathSafe(c.Query("path"))
	if err != nil {
		return utils.SendError(c, fiber.StatusForbidden, err.Error())
	}
	if path == "/" {
		return utils.SendError(c, fiber.StatusForbidden, "cannot delete root")
	}
	if err := os.RemoveAll(path); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "deleted"})
}

func FilesRename(c *fiber.Ctx) error {
	var body struct {
		OldPath string `json:"old_path"`
		NewPath string `json:"new_path"`
	}
	c.BodyParser(&body)
	old, err := sanitizePathSafe(body.OldPath)
	if err != nil {
		return utils.SendError(c, fiber.StatusForbidden, err.Error())
	}
	new_, err := sanitizePathSafe(body.NewPath)
	if err != nil {
		return utils.SendError(c, fiber.StatusForbidden, err.Error())
	}
	if err := os.Rename(old, new_); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "renamed"})
}

func FilesDownload(c *fiber.Ctx) error {
	path, err := sanitizePathSafe(c.Query("path"))
	if err != nil {
		return utils.SendError(c, fiber.StatusForbidden, err.Error())
	}
	info, err := os.Stat(path)
	if err != nil || info.IsDir() {
		return utils.SendError(c, fiber.StatusNotFound, "file not found")
	}
	mimeType := mime.TypeByExtension(filepath.Ext(path))
	if mimeType == "" {
		mimeType = "application/octet-stream"
	}
	c.Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, info.Name()))
	c.Set("Content-Type", mimeType)
	return c.SendFile(path)
}

func FilesUpload(c *fiber.Ctx) error {
	dir, err := sanitizePathSafe(c.FormValue("path", "/tmp"))
	if err != nil {
		return utils.SendError(c, fiber.StatusForbidden, err.Error())
	}
	file, err := c.FormFile("file")
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "no file provided")
	}
	dest := filepath.Join(dir, filepath.Base(file.Filename))
	src, err := file.Open()
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer src.Close()
	out, err := os.Create(dest)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer out.Close()
	io.Copy(out, src)
	return utils.SendSuccess(c, fiber.Map{"path": dest, "message": "uploaded"})
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
