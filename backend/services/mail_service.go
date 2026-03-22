package services

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strings"

	"github.com/panel/core/database"
	"github.com/panel/core/dto"
	"github.com/panel/core/models"
	"github.com/panel/core/utils"
)

const (
	postfixDir    = "/etc/postfix/panel"
	dovecotDir    = "/etc/dovecot/panel"
	mailboxBase   = "/var/mail/panel"
	virtualDomains = "/etc/postfix/panel/virtual_domains"
	virtualMailboxes = "/etc/postfix/panel/virtual_mailboxes"
	virtualAliases   = "/etc/postfix/panel/virtual_aliases"
	dovecotPasswd    = "/etc/dovecot/panel/passwd"
)

// ─── Domain ───────────────────────────────────────────────────────────────────

func GetMailDomains() ([]dto.MailDomainResponse, error) {
	var domains []models.MailDomain
	if err := database.DB.Preload("Accounts").Preload("Forwarders").Find(&domains).Error; err != nil {
		return nil, err
	}
	result := make([]dto.MailDomainResponse, 0, len(domains))
	for _, d := range domains {
		result = append(result, toMailDomainResponse(d))
	}
	return result, nil
}

func GetMailDomain(id uint) (*dto.MailDomainResponse, error) {
	var d models.MailDomain
	if err := database.DB.Preload("Accounts").Preload("Forwarders").First(&d, id).Error; err != nil {
		return nil, errors.New("domain not found")
	}
	r := toMailDomainResponse(d)
	return &r, nil
}

func CreateMailDomain(req dto.CreateMailDomainRequest) (*dto.MailDomainResponse, error) {
	domain := strings.ToLower(strings.TrimSpace(req.Domain))
	if domain == "" {
		return nil, errors.New("domain cannot be empty")
	}

	md := models.MailDomain{Domain: domain, IsActive: true}
	if err := database.DB.Create(&md).Error; err != nil {
		return nil, errors.New("domain already exists")
	}

	_ = reloadPostfix()
	r := toMailDomainResponse(md)
	return &r, nil
}

func DeleteMailDomain(id uint) error {
	var d models.MailDomain
	if err := database.DB.First(&d, id).Error; err != nil {
		return errors.New("domain not found")
	}
	// cascade delete accounts and forwarders
	database.DB.Where("domain_id = ?", id).Delete(&models.MailAccount{})
	database.DB.Where("domain_id = ?", id).Delete(&models.MailForwarder{})
	database.DB.Delete(&d)
	_ = reloadPostfix()
	return nil
}

// ─── Accounts ─────────────────────────────────────────────────────────────────

func GetMailAccounts(domainID uint) ([]dto.MailAccountResponse, error) {
	var accounts []models.MailAccount
	if err := database.DB.Preload("Domain").Where("domain_id = ?", domainID).Find(&accounts).Error; err != nil {
		return nil, err
	}
	result := make([]dto.MailAccountResponse, 0, len(accounts))
	for _, a := range accounts {
		result = append(result, toMailAccountResponse(a))
	}
	return result, nil
}

func CreateMailAccount(domainID uint, req dto.CreateMailAccountRequest) (*dto.MailAccountResponse, error) {
	var domain models.MailDomain
	if err := database.DB.First(&domain, domainID).Error; err != nil {
		return nil, errors.New("domain not found")
	}

	username := strings.ToLower(strings.TrimSpace(req.Username))
	quota := req.QuotaMB
	if quota <= 0 {
		quota = 500
	}

	hash, err := utils.HashPassword(req.Password)
	if err != nil {
		return nil, err
	}

	// Check duplicate
	var count int64
	database.DB.Model(&models.MailAccount{}).
		Where("domain_id = ? AND username = ?", domainID, username).
		Count(&count)
	if count > 0 {
		return nil, fmt.Errorf("account %s@%s already exists", username, domain.Domain)
	}

	account := models.MailAccount{
		DomainID:     domainID,
		Username:     username,
		PasswordHash: hash,
		PasswordPlain: req.Password,
		QuotaMB:      quota,
		IsActive:     true,
	}

	if err := database.DB.Create(&account).Error; err != nil {
		return nil, err
	}

	account.Domain = domain
	_ = writeMailConfigs()
	r := toMailAccountResponse(account)
	return &r, nil
}

func UpdateMailAccount(id uint, req dto.UpdateMailAccountRequest) (*dto.MailAccountResponse, error) {
	var account models.MailAccount
	if err := database.DB.Preload("Domain").First(&account, id).Error; err != nil {
		return nil, errors.New("account not found")
	}

	updates := map[string]interface{}{}
	if req.Password != "" {
		hash, err := utils.HashPassword(req.Password)
		if err != nil {
			return nil, err
		}
		updates["password_hash"] = hash
		updates["password_plain"] = req.Password
	}
	if req.QuotaMB > 0 {
		updates["quota_mb"] = req.QuotaMB
	}
	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
	}

	database.DB.Model(&account).Updates(updates)
	_ = writeMailConfigs()
	r := toMailAccountResponse(account)
	return &r, nil
}

func DeleteMailAccount(id uint) error {
	var account models.MailAccount
	if err := database.DB.First(&account, id).Error; err != nil {
		return errors.New("account not found")
	}
	database.DB.Delete(&account)
	_ = writeMailConfigs()
	return nil
}

// ─── Forwarders ───────────────────────────────────────────────────────────────

func GetMailForwarders(domainID uint) ([]dto.MailForwarderResponse, error) {
	var fwds []models.MailForwarder
	database.DB.Where("domain_id = ?", domainID).Find(&fwds)
	result := make([]dto.MailForwarderResponse, 0, len(fwds))
	for _, f := range fwds {
		result = append(result, toMailForwarderResponse(f))
	}
	return result, nil
}

func CreateMailForwarder(domainID uint, req dto.CreateMailForwarderRequest) (*dto.MailForwarderResponse, error) {
	var domain models.MailDomain
	if err := database.DB.First(&domain, domainID).Error; err != nil {
		return nil, errors.New("domain not found")
	}

	source := strings.ToLower(strings.TrimSpace(req.Source))
	if !strings.Contains(source, "@") {
		source = source + "@" + domain.Domain
	}

	fwd := models.MailForwarder{
		DomainID:    domainID,
		Source:      source,
		Destination: strings.TrimSpace(req.Destination),
	}

	if err := database.DB.Create(&fwd).Error; err != nil {
		return nil, errors.New("forwarder already exists")
	}

	_ = writeMailConfigs()
	r := toMailForwarderResponse(fwd)
	return &r, nil
}

func DeleteMailForwarder(id uint) error {
	if err := database.DB.Delete(&models.MailForwarder{}, id).Error; err != nil {
		return errors.New("forwarder not found")
	}
	_ = writeMailConfigs()
	return nil
}

// ─── Config file writers ──────────────────────────────────────────────────────

func writeMailConfigs() error {
	// Create dirs if not exist (only works when postfix is installed)
	for _, dir := range []string{postfixDir, dovecotDir} {
		_ = os.MkdirAll(dir, 0755)
	}

	var domains []models.MailDomain
	database.DB.Preload("Accounts").Preload("Forwarders").Find(&domains)

	// 1. virtual_domains
	var domainLines []string
	for _, d := range domains {
		if d.IsActive {
			domainLines = append(domainLines, d.Domain+" OK")
		}
	}
	_ = os.WriteFile(virtualDomains, []byte(strings.Join(domainLines, "\n")+"\n"), 0644)

	// 2. virtual_mailboxes
	var mailboxLines []string
	for _, d := range domains {
		if !d.IsActive {
			continue
		}
		for _, a := range d.Accounts {
			if a.IsActive {
				mailboxLines = append(mailboxLines,
					fmt.Sprintf("%s@%s %s/%s/", a.Username, d.Domain, d.Domain, a.Username))
			}
		}
	}
	_ = os.WriteFile(virtualMailboxes, []byte(strings.Join(mailboxLines, "\n")+"\n"), 0644)

	// 3. virtual_aliases (forwarders)
	var aliasLines []string
	for _, d := range domains {
		for _, f := range d.Forwarders {
			aliasLines = append(aliasLines, fmt.Sprintf("%s %s", f.Source, f.Destination))
		}
	}
	_ = os.WriteFile(virtualAliases, []byte(strings.Join(aliasLines, "\n")+"\n"), 0644)

	// 4. dovecot passwd file
	var passwdLines []string
	for _, d := range domains {
		if !d.IsActive {
			continue
		}
		for _, a := range d.Accounts {
			if a.IsActive {
				// Format: user@domain:{PLAIN}password:uid:gid::maildir
				passwdLines = append(passwdLines,
					fmt.Sprintf("%s@%s:{PLAIN}%s:5000:5000::%s/%s/%s/",
						a.Username, d.Domain, a.PasswordPlain,
						mailboxBase, d.Domain, a.Username))
			}
		}
	}
	_ = os.WriteFile(dovecotPasswd, []byte(strings.Join(passwdLines, "\n")+"\n"), 0600)

	// Run postmap on mailbox and alias files (only works if postfix installed)
	_ = runCmd("postmap", virtualMailboxes)
	_ = runCmd("postmap", virtualAliases)
	_ = runCmd("postmap", virtualDomains)

	return reloadPostfix()
}

func reloadPostfix() error {
	return runCmd("postfix", "reload")
}

func runCmd(name string, args ...string) error {
	cmd := exec.Command(name, args...)
	return cmd.Run()
}

// ─── Converters ───────────────────────────────────────────────────────────────

func toMailDomainResponse(d models.MailDomain) dto.MailDomainResponse {
	r := dto.MailDomainResponse{
		ID:        d.ID,
		Domain:    d.Domain,
		IsActive:  d.IsActive,
		CreatedAt: d.CreatedAt.Format("2006-01-02T15:04:05Z"),
	}
	for _, a := range d.Accounts {
		r.AccountCount++
		r.Accounts = append(r.Accounts, toMailAccountResponse(a))
	}
	for _, f := range d.Forwarders {
		r.Forwarders = append(r.Forwarders, toMailForwarderResponse(f))
	}
	return r
}

func toMailAccountResponse(a models.MailAccount) dto.MailAccountResponse {
	domain := a.Domain.Domain
	return dto.MailAccountResponse{
		ID:       a.ID,
		Username: a.Username,
		Email:    fmt.Sprintf("%s@%s", a.Username, domain),
		Domain:   domain,
		QuotaMB:  a.QuotaMB,
		IsActive: a.IsActive,
	}
}

func toMailForwarderResponse(f models.MailForwarder) dto.MailForwarderResponse {
	return dto.MailForwarderResponse{
		ID:          f.ID,
		Source:      f.Source,
		Destination: f.Destination,
	}
}
