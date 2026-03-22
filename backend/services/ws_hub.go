package services

import (
	"encoding/json"
	"sync"
	"time"

	"github.com/gofiber/contrib/websocket"
	"github.com/panel/core/dto"
)

type Client struct {
	Conn   *websocket.Conn
	UserID uint
	Send   chan []byte
}

type Hub struct {
	clients    map[*Client]bool
	register   chan *Client
	unregister chan *Client
	broadcast  chan []byte
	mu         sync.RWMutex
}

var WSHub = &Hub{
	clients:    make(map[*Client]bool),
	register:   make(chan *Client, 16),
	unregister: make(chan *Client, 16),
	broadcast:  make(chan []byte, 256),
}

func (h *Hub) Run() {
	// Start metrics broadcaster
	go h.metricsLoop()

	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.Send)
			}
			h.mu.Unlock()

		case msg := <-h.broadcast:
			h.mu.RLock()
			for client := range h.clients {
				select {
				case client.Send <- msg:
				default:
					// Client buffer full, skip
				}
			}
			h.mu.RUnlock()
		}
	}
}

func (h *Hub) metricsLoop() {
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()

	for range ticker.C {
		snapshot := GetMetrics()
		msg := dto.WSMessage{
			Type:    "metrics.snapshot",
			Payload: snapshot,
			Ts:      snapshot.Timestamp,
		}
		data, err := json.Marshal(msg)
		if err != nil {
			continue
		}
		h.mu.RLock()
		hasClients := len(h.clients) > 0
		h.mu.RUnlock()
		if hasClients {
			h.broadcast <- data
		}
	}
}

func (h *Hub) Register(c *Client) {
	h.register <- c
}

func (h *Hub) Unregister(c *Client) {
	h.unregister <- c
}
