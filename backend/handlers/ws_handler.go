package handlers

import (
	"log"

	"github.com/gofiber/contrib/websocket"
	"github.com/panel/core/services"
)

func WSHandler(c *websocket.Conn) {
	userID := c.Locals("userID").(uint)

	client := &services.Client{
		Conn:   c,
		UserID: userID,
		Send:   make(chan []byte, 64),
	}

	services.WSHub.Register(client)
	defer services.WSHub.Unregister(client)

	// Writer goroutine
	go func() {
		for msg := range client.Send {
			if err := c.WriteMessage(websocket.TextMessage, msg); err != nil {
				log.Printf("WS write error: %v", err)
				return
			}
		}
	}()

	// Reader loop (keep connection alive, handle pings)
	for {
		if _, _, err := c.ReadMessage(); err != nil {
			break
		}
	}
}
