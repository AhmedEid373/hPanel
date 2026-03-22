package handlers

import (
	"bufio"
	"os/exec"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/panel/core/utils"
)

type PackageDef struct {
	ID       string `json:"id"`
	Label    string `json:"label"`
	Category string `json:"category"`
	Desc     string `json:"desc"`
	Icon     string `json:"icon"`
	binary   string
	checkPkg string
	cmd      string
}

type InstallJob struct {
	PackID  string    `json:"pack_id"`
	Status  string    `json:"status"` // running | done | failed
	Output  string    `json:"output"`
	StartAt time.Time `json:"start_at"`
}

var (
	installMu   sync.RWMutex
	installJobs = make(map[string]*InstallJob)
)

var installable = []PackageDef{
	// Web
	{ID: "nginx", Label: "Nginx", Category: "Web Sunucusu", Desc: "Yüksek performanslı reverse proxy ve web sunucusu", Icon: "🌐",
		binary: "nginx", checkPkg: "nginx",
		cmd: "apt-get update -qq && apt-get install -y nginx && systemctl enable nginx && systemctl start nginx"},
	{ID: "apache2", Label: "Apache2", Category: "Web Sunucusu", Desc: "Dünya genelinde en yaygın kullanılan web sunucusu", Icon: "🌐",
		binary: "apache2", checkPkg: "apache2",
		cmd: "apt-get update -qq && apt-get install -y apache2 && systemctl enable apache2 && systemctl start apache2"},
	// PHP
	{ID: "php83", Label: "PHP 8.3", Category: "PHP", Desc: "PHP 8.3 + FPM + MySQL + GD + ZIP + mbstring + intl", Icon: "🐘",
		binary: "php8.3", checkPkg: "php8.3-fpm",
		cmd: "apt-get update -qq && apt-get install -y php8.3 php8.3-fpm php8.3-mysql php8.3-curl php8.3-gd php8.3-mbstring php8.3-xml php8.3-zip php8.3-intl php8.3-bcmath php8.3-imagick && systemctl enable php8.3-fpm && systemctl start php8.3-fpm"},
	{ID: "php82", Label: "PHP 8.2", Category: "PHP", Desc: "PHP 8.2 + FPM + yaygın eklentiler", Icon: "🐘",
		binary: "php8.2", checkPkg: "php8.2-fpm",
		cmd: "apt-get update -qq && apt-get install -y php8.2 php8.2-fpm php8.2-mysql php8.2-curl php8.2-gd php8.2-mbstring php8.2-xml php8.2-zip php8.2-intl php8.2-bcmath && systemctl enable php8.2-fpm && systemctl start php8.2-fpm"},
	// Runtime
	{ID: "nodejs", Label: "Node.js LTS", Category: "Runtime", Desc: "Node.js LTS + npm (NodeSource deposu ile)", Icon: "🟩",
		binary: "node", checkPkg: "nodejs",
		cmd: "curl -fsSL https://deb.nodesource.com/setup_lts.x | bash - && apt-get install -y nodejs"},
	{ID: "python3", Label: "Python 3 + pip", Category: "Runtime", Desc: "Python 3 + pip + venv", Icon: "🐍",
		binary: "python3", checkPkg: "python3",
		cmd: "apt-get update -qq && apt-get install -y python3 python3-pip python3-venv"},
	// Database
	{ID: "mariadb", Label: "MariaDB", Category: "Veritabanı", Desc: "MySQL uyumlu yüksek performanslı veritabanı", Icon: "🗄️",
		binary: "mariadbd", checkPkg: "mariadb-server",
		cmd: "apt-get update -qq && apt-get install -y mariadb-server && systemctl enable mariadb && systemctl start mariadb"},
	{ID: "mysql", Label: "MySQL 8", Category: "Veritabanı", Desc: "MySQL 8.0 veritabanı sunucusu", Icon: "🗄️",
		binary: "mysqld", checkPkg: "mysql-server",
		cmd: "apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y mysql-server && systemctl enable mysql && systemctl start mysql"},
	{ID: "postgresql", Label: "PostgreSQL", Category: "Veritabanı", Desc: "Gelişmiş açık kaynak ilişkisel veritabanı", Icon: "🗄️",
		binary: "psql", checkPkg: "postgresql",
		cmd: "apt-get update -qq && apt-get install -y postgresql && systemctl enable postgresql && systemctl start postgresql"},
	{ID: "redis", Label: "Redis", Category: "Önbellek", Desc: "Bellek içi veri yapısı ve önbellek sunucusu", Icon: "⚡",
		binary: "redis-server", checkPkg: "redis-server",
		cmd: "apt-get update -qq && apt-get install -y redis-server && systemctl enable redis-server && systemctl start redis-server"},
	// Security
	{ID: "certbot", Label: "Certbot (Let's Encrypt)", Category: "SSL", Desc: "Ücretsiz SSL sertifikası + otomatik yenileme", Icon: "🔒",
		binary: "certbot", checkPkg: "certbot",
		cmd: "apt-get update -qq && apt-get install -y certbot python3-certbot-nginx"},
	{ID: "fail2ban", Label: "Fail2ban", Category: "Güvenlik", Desc: "Brute-force saldırılarına karşı otomatik engelleme", Icon: "🛡️",
		binary: "fail2ban-client", checkPkg: "fail2ban",
		cmd: "apt-get update -qq && apt-get install -y fail2ban && systemctl enable fail2ban && systemctl start fail2ban"},
	// Container
	{ID: "docker", Label: "Docker", Category: "Container", Desc: "Endüstri standardı container platformu", Icon: "🐳",
		binary: "docker", checkPkg: "docker-ce",
		cmd: "curl -fsSL https://get.docker.com | sh && systemctl enable docker && systemctl start docker"},
	// Panels
	{ID: "casaos", Label: "CasaOS", Category: "Panel", Desc: "Ev/küçük sunucu yönetim paneli, uygulama mağazası dahil", Icon: "🏠",
		binary: "casaos", checkPkg: "",
		cmd: "curl -fsSL https://get.casaos.io | bash"},
	// Apps
	{ID: "wordpress", Label: "WordPress", Category: "CMS", Desc: "Nginx + MariaDB + PHP kurulumu gerektirir. /var/www/wordpress altına kurar", Icon: "📝",
		binary: "", checkPkg: "",
		cmd: `cd /var/www && mkdir -p wordpress && curl -fsSL https://wordpress.org/latest.tar.gz | tar -xz --strip-components=1 -C wordpress && chown -R www-data:www-data wordpress && echo "WordPress /var/www/wordpress dizinine kuruldu. Nginx vhost ayarını kendiniz yapın."`},
	{ID: "composer", Label: "Composer", Category: "PHP", Desc: "PHP paket yöneticisi", Icon: "🎼",
		binary: "composer", checkPkg: "",
		cmd: `php -r "copy('https://getcomposer.org/installer', 'composer-setup.php');" && php composer-setup.php --install-dir=/usr/local/bin --filename=composer && php -r "unlink('composer-setup.php');"`},
}

func isPackageInstalled(pkg PackageDef) bool {
	if pkg.binary != "" {
		if _, err := exec.LookPath(pkg.binary); err == nil {
			return true
		}
	}
	if pkg.checkPkg != "" {
		out, err := exec.Command("dpkg", "-l", pkg.checkPkg).Output()
		if err == nil && strings.Contains(string(out), "ii  "+pkg.checkPkg) {
			return true
		}
	}
	return false
}

func GetInstallable(c *fiber.Ctx) error {
	type PkgStatus struct {
		PackageDef
		Installed bool        `json:"installed"`
		Job       *InstallJob `json:"job,omitempty"`
	}

	result := make([]PkgStatus, 0, len(installable))
	for _, pkg := range installable {
		installMu.RLock()
		job := installJobs[pkg.ID]
		installMu.RUnlock()

		result = append(result, PkgStatus{
			PackageDef: pkg,
			Installed:  isPackageInstalled(pkg),
			Job:        job,
		})
	}
	return utils.SendSuccess(c, result)
}

func InstallPackage(c *fiber.Ctx) error {
	id := c.Params("id")

	var pkg *PackageDef
	for i := range installable {
		if installable[i].ID == id {
			pkg = &installable[i]
			break
		}
	}
	if pkg == nil {
		return utils.SendError(c, fiber.StatusBadRequest, "bilinmeyen paket: "+id)
	}

	installMu.Lock()
	if job, exists := installJobs[id]; exists && job.Status == "running" {
		installMu.Unlock()
		return utils.SendError(c, fiber.StatusConflict, "kurulum zaten çalışıyor")
	}
	job := &InstallJob{
		PackID:  id,
		Status:  "running",
		StartAt: time.Now(),
		Output:  "$ " + pkg.cmd + "\n\n",
	}
	installJobs[id] = job
	installMu.Unlock()

	go func() {
		cmd := exec.Command("sh", "-c", "DEBIAN_FRONTEND=noninteractive "+pkg.cmd)
		pr, _ := cmd.StdoutPipe()
		cmd.Stderr = cmd.Stdout

		if err := cmd.Start(); err != nil {
			installMu.Lock()
			job.Status = "failed"
			job.Output += "[BAŞLATMA HATASI] " + err.Error()
			installMu.Unlock()
			return
		}

		scanner := bufio.NewScanner(pr)
		for scanner.Scan() {
			line := scanner.Text()
			installMu.Lock()
			job.Output += line + "\n"
			installMu.Unlock()
		}

		err := cmd.Wait()
		installMu.Lock()
		if err != nil {
			job.Status = "failed"
			job.Output += "\n[BAŞARISIZ: " + err.Error() + "]"
		} else {
			job.Status = "done"
			job.Output += "\n[KURULUM TAMAMLANDI ✓]"
		}
		installMu.Unlock()
	}()

	return utils.SendSuccess(c, fiber.Map{"message": "kurulum başlatıldı", "id": id})
}

func GetInstallStatus(c *fiber.Ctx) error {
	id := c.Params("id")
	installMu.RLock()
	job, exists := installJobs[id]
	installMu.RUnlock()
	if !exists {
		return utils.SendError(c, fiber.StatusNotFound, "kurulum işlemi bulunamadı")
	}
	return utils.SendSuccess(c, job)
}
