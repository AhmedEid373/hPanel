package utils

import "github.com/gofiber/fiber/v2"

type APIResponse struct {
	Success   bool        `json:"success"`
	Data      interface{} `json:"data,omitempty"`
	Error     string      `json:"error,omitempty"`
	RequestID string      `json:"request_id,omitempty"`
}

func SendSuccess(c *fiber.Ctx, data interface{}) error {
	rid, _ := c.Locals("requestID").(string)
	return c.JSON(APIResponse{
		Success:   true,
		Data:      data,
		RequestID: rid,
	})
}

func SendError(c *fiber.Ctx, status int, message string) error {
	rid, _ := c.Locals("requestID").(string)
	return c.Status(status).JSON(APIResponse{
		Success:   false,
		Error:     message,
		RequestID: rid,
	})
}
