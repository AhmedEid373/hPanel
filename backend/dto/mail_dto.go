package dto

type CreateMailDomainRequest struct {
	Domain string `json:"domain" validate:"required"`
}

type CreateMailAccountRequest struct {
	Username string `json:"username" validate:"required,min=1,max=64"`
	Password string `json:"password" validate:"required,min=6"`
	QuotaMB  int    `json:"quota_mb"`
}

type UpdateMailAccountRequest struct {
	Password string `json:"password"`
	QuotaMB  int    `json:"quota_mb"`
	IsActive *bool  `json:"is_active"`
}

type CreateMailForwarderRequest struct {
	Source      string `json:"source" validate:"required"`
	Destination string `json:"destination" validate:"required,email"`
}

type MailDomainResponse struct {
	ID           uint                   `json:"id"`
	Domain       string                 `json:"domain"`
	IsActive     bool                   `json:"is_active"`
	AccountCount int                    `json:"account_count"`
	Accounts     []MailAccountResponse  `json:"accounts,omitempty"`
	Forwarders   []MailForwarderResponse `json:"forwarders,omitempty"`
	CreatedAt    string                 `json:"created_at"`
}

type MailAccountResponse struct {
	ID       uint   `json:"id"`
	Username string `json:"username"`
	Email    string `json:"email"`
	Domain   string `json:"domain"`
	QuotaMB  int    `json:"quota_mb"`
	IsActive bool   `json:"is_active"`
}

type MailForwarderResponse struct {
	ID          uint   `json:"id"`
	Source      string `json:"source"`
	Destination string `json:"destination"`
}
