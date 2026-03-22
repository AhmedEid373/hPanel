package handlers

import (
	"strconv"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/dto"
	"github.com/panel/core/services"
	"github.com/panel/core/utils"
)

// ─── Domains ──────────────────────────────────────────────────────────────────

func GetMailDomains(c *fiber.Ctx) error {
	domains, err := services.GetMailDomains()
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "failed to fetch domains")
	}
	return utils.SendSuccess(c, domains)
}

func GetMailDomain(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	domain, err := services.GetMailDomain(uint(id))
	if err != nil {
		return utils.SendError(c, fiber.StatusNotFound, err.Error())
	}
	return utils.SendSuccess(c, domain)
}

func CreateMailDomain(c *fiber.Ctx) error {
	var req dto.CreateMailDomainRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid request")
	}
	domain, err := services.CreateMailDomain(req)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true, "data": domain, "request_id": c.Locals("requestID"),
	})
}

func DeleteMailDomain(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid id")
	}
	if err := services.DeleteMailDomain(uint(id)); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "domain deleted"})
}

// ─── Accounts ─────────────────────────────────────────────────────────────────

func GetMailAccounts(c *fiber.Ctx) error {
	id, _ := strconv.ParseUint(c.Params("id"), 10, 32)
	accounts, err := services.GetMailAccounts(uint(id))
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "failed to fetch accounts")
	}
	return utils.SendSuccess(c, accounts)
}

func CreateMailAccount(c *fiber.Ctx) error {
	id, _ := strconv.ParseUint(c.Params("id"), 10, 32)
	var req dto.CreateMailAccountRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid request")
	}
	account, err := services.CreateMailAccount(uint(id), req)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true, "data": account, "request_id": c.Locals("requestID"),
	})
}

func UpdateMailAccount(c *fiber.Ctx) error {
	id, _ := strconv.ParseUint(c.Params("aid"), 10, 32)
	var req dto.UpdateMailAccountRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid request")
	}
	account, err := services.UpdateMailAccount(uint(id), req)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	return utils.SendSuccess(c, account)
}

func DeleteMailAccount(c *fiber.Ctx) error {
	id, _ := strconv.ParseUint(c.Params("aid"), 10, 32)
	if err := services.DeleteMailAccount(uint(id)); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "account deleted"})
}

// ─── Forwarders ───────────────────────────────────────────────────────────────

func GetMailForwarders(c *fiber.Ctx) error {
	id, _ := strconv.ParseUint(c.Params("id"), 10, 32)
	fwds, err := services.GetMailForwarders(uint(id))
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "failed")
	}
	return utils.SendSuccess(c, fwds)
}

func CreateMailForwarder(c *fiber.Ctx) error {
	id, _ := strconv.ParseUint(c.Params("id"), 10, 32)
	var req dto.CreateMailForwarderRequest
	if err := c.BodyParser(&req); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "invalid request")
	}
	fwd, err := services.CreateMailForwarder(uint(id), req)
	if err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true, "data": fwd, "request_id": c.Locals("requestID"),
	})
}

func DeleteMailForwarder(c *fiber.Ctx) error {
	id, _ := strconv.ParseUint(c.Params("fid"), 10, 32)
	if err := services.DeleteMailForwarder(uint(id)); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, err.Error())
	}
	return utils.SendSuccess(c, fiber.Map{"message": "forwarder deleted"})
}
