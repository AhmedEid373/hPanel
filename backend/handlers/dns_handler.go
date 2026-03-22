package handlers

import (
	"crypto/tls"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

const (
	cpanelHost = "https://193.111.77.77:2083"
	cpanelUser = "bilgicod"
	cpanelPass = "hEy#5153."
)

var cpanelClient = &http.Client{
	Transport: &http.Transport{
		TLSClientConfig: &tls.Config{InsecureSkipVerify: true},
	},
}

func cpanelBasicAuth() string {
	return "Basic " + base64.StdEncoding.EncodeToString([]byte(cpanelUser+":"+cpanelPass))
}

func cpanelAPI2(module, function string, params map[string]string) (map[string]any, error) {
	q := url.Values{}
	q.Set("cpanel_jsonapi_user", cpanelUser)
	q.Set("cpanel_jsonapi_module", module)
	q.Set("cpanel_jsonapi_func", function)
	for k, v := range params {
		q.Set(k, v)
	}

	req, err := http.NewRequest("GET", cpanelHost+"/json-api/cpanel?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", cpanelBasicAuth())

	resp, err := cpanelClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	var result map[string]any
	json.Unmarshal(body, &result)
	return result, nil
}

func cpanelUAPI(module, function string, params map[string]string) (map[string]any, error) {
	q := url.Values{}
	for k, v := range params {
		q.Set(k, v)
	}

	req, err := http.NewRequest("GET", cpanelHost+"/execute/"+module+"/"+function+"?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", cpanelBasicAuth())

	resp, err := cpanelClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	var result map[string]any
	json.Unmarshal(body, &result)
	return result, nil
}

// DNSAgentStatus - cPanel bağlantısını kontrol et
func DNSAgentStatus(c *fiber.Ctx) error {
	r, err := cpanelUAPI("DNS", "parse_zone", map[string]string{"zone": "bilgicoderteam.tr"})
	if err != nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "cPanel'e ulaşılamıyor: "+err.Error())
	}
	if r["status"] == nil || r["status"] == float64(0) {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "cPanel bağlantısı başarısız")
	}
	return utils.SendSuccess(c, fiber.Map{"status": "ok", "user": cpanelUser})
}

// DNSListDomains - cPanel'deki domainleri listele
func DNSListDomains(c *fiber.Ctx) error {
	r, err := cpanelAPI2("DomainLookup", "getbasedomains", nil)
	if err != nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "cPanel hatası: "+err.Error())
	}
	cpResult, _ := r["cpanelresult"].(map[string]any)
	data, _ := cpResult["data"].([]any)
	domains := []string{}
	for _, d := range data {
		if dm, ok := d.(map[string]any); ok {
			if domain, ok := dm["domain"].(string); ok {
				domains = append(domains, domain)
			}
		}
	}
	return utils.SendSuccess(c, fiber.Map{"domains": domains})
}

// DNSListRecords - Domain DNS kayıtlarını listele
func DNSListRecords(c *fiber.Ctx) error {
	domain := c.Query("domain")
	rtype := c.Query("type")
	if domain == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "domain parametresi gerekli")
	}

	params := map[string]string{"domain": domain}
	if rtype != "" {
		params["type"] = rtype
	}

	r, err := cpanelAPI2("ZoneEdit", "fetchzone_records", params)
	if err != nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "cPanel hatası: "+err.Error())
	}

	cpResult, _ := r["cpanelresult"].(map[string]any)
	rawRecords, _ := cpResult["data"].([]any)

	records := []map[string]any{}
	for _, rec := range rawRecords {
		if rm, ok := rec.(map[string]any); ok {
			if rm["line"] != nil {
				records = append(records, map[string]any{
					"line":       rm["line"],
					"name":       rm["name"],
					"type":       rm["type"],
					"ttl":        rm["ttl"],
					"address":    rm["address"],
					"cname":      rm["cname"],
					"exchange":   rm["exchange"],
					"preference": rm["preference"],
					"txtdata":    rm["txtdata"],
				})
			}
		}
	}
	return utils.SendSuccess(c, fiber.Map{"records": records})
}

// DNSAddRecord - DNS kaydı ekle
func DNSAddRecord(c *fiber.Ctx) error {
	var req struct {
		Domain   string `json:"domain"`
		Name     string `json:"name"`
		Type     string `json:"type"`
		Value    string `json:"value"`
		TTL      int    `json:"ttl"`
		Priority int    `json:"priority"`
	}
	if err := c.BodyParser(&req); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "Geçersiz istek")
	}
	if req.Domain == "" || req.Name == "" || req.Type == "" || req.Value == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "domain, name, type, value gerekli")
	}
	if req.TTL == 0 {
		req.TTL = 300
	}

	params := map[string]string{
		"domain": req.Domain,
		"name":   req.Name,
		"type":   req.Type,
		"ttl":    fmt.Sprintf("%d", req.TTL),
	}

	switch strings.ToUpper(req.Type) {
	case "A", "AAAA":
		params["address"] = req.Value
	case "CNAME":
		params["cname"] = req.Value
	case "MX":
		params["exchange"] = req.Value
		params["preference"] = fmt.Sprintf("%d", req.Priority)
		if req.Priority == 0 {
			params["preference"] = "10"
		}
	case "TXT":
		params["txtdata"] = req.Value
	}

	r, err := cpanelAPI2("ZoneEdit", "add_zone_record", params)
	if err != nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "cPanel hatası: "+err.Error())
	}

	cpResult, _ := r["cpanelresult"].(map[string]any)
	data, _ := cpResult["data"].([]any)
	if len(data) > 0 {
		if dm, ok := data[0].(map[string]any); ok {
			if result, ok := dm["result"].(map[string]any); ok {
				if result["status"] == float64(1) {
					return utils.SendSuccess(c, fiber.Map{"success": true})
				}
				return utils.SendError(c, fiber.StatusInternalServerError, fmt.Sprintf("%v", result["statusmsg"]))
			}
		}
	}
	return utils.SendError(c, fiber.StatusInternalServerError, "DNS kaydı eklenemedi")
}

// DNSDeleteRecord - DNS kaydı sil
func DNSDeleteRecord(c *fiber.Ctx) error {
	domain := c.Query("domain")
	line := c.Query("line")
	if domain == "" || line == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "domain ve line gerekli")
	}

	r, err := cpanelAPI2("ZoneEdit", "remove_zone_record", map[string]string{
		"domain": domain,
		"line":   line,
	})
	if err != nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "cPanel hatası: "+err.Error())
	}

	cpResult, _ := r["cpanelresult"].(map[string]any)
	data, _ := cpResult["data"].([]any)
	if len(data) > 0 {
		if dm, ok := data[0].(map[string]any); ok {
			if result, ok := dm["result"].(map[string]any); ok {
				if result["status"] == float64(1) {
					return utils.SendSuccess(c, fiber.Map{"success": true})
				}
			}
		}
	}
	return utils.SendError(c, fiber.StatusInternalServerError, "DNS kaydı silinemedi")
}

func DNSGetConfig(c *fiber.Ctx) error {
	return utils.SendSuccess(c, fiber.Map{"configured": true, "user": cpanelUser})
}
