(() => {
  const cfg = window.KBEM_CONFIG || {};

  const ready =
    typeof cfg.SUPABASE_URL === "string" &&
    cfg.SUPABASE_URL.startsWith("https://") &&
    typeof cfg.SUPABASE_ANON_KEY === "string" &&
    (
      cfg.SUPABASE_ANON_KEY.startsWith("ey") ||
      cfg.SUPABASE_ANON_KEY.startsWith("sb_publishable_")
    );

  const sb = ready
    ? window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_ANON_KEY
      )
    : null;

  let lang = "fr";

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  // Année
  const year = document.getElementById("year");
  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // Changement de langue
  const langBtn = document.getElementById("langBtn");

  if (langBtn) {
    langBtn.addEventListener("click", () => {
      lang = lang === "fr" ? "en" : "fr";

      document.documentElement.lang = lang;
      langBtn.textContent = lang === "fr" ? "EN" : "FR";

      document.querySelectorAll("[data-fr]").forEach(el => {
        el.textContent = el.dataset[lang];
      });

      loadPublicServices();
    });
  }

  // Menu mobile
  const menuBtn = document.getElementById("menuBtn");

  if (menuBtn) {
    menuBtn.addEventListener("click", () => {
      document.getElementById("nav").classList.toggle("open");
    });
  }

  // Formulaires
  async function submitForm(formId, table, statusId) {
    const form = document.getElementById(formId);
    if (!form) return;

    form.addEventListener("submit", async e => {
      e.preventDefault();

      const status = document.getElementById(statusId);

      if (!sb) {
        status.textContent = "Configuration Supabase requise avant l'envoi.";
        return;
      }

      const data = Object.fromEntries(
        new FormData(form).entries()
      );

      try {
        const { error } = await sb.from(table).insert(data);

        if (error) throw error;

        status.textContent = lang === "fr"
          ? "Votre demande a été envoyée. Merci !"
          : "Your request has been sent. Thank you!";

        form.reset();

      } catch (err) {
        status.textContent = "Erreur : " + err.message;
      }
    });
  }

  submitForm("contactForm", "contact_messages", "contactStatus");
  submitForm("quoteForm", "quote_requests", "quoteStatus");

  // Chargement dynamique des services depuis Supabase
  async function loadPublicServices() {
    const grid = document.getElementById("servicesGrid");

    if (!grid) return;

    if (!sb) {
      console.error("Configuration Supabase introuvable.");
      return;
    }
console.log("AVANT REQUÊTE SUPABASE");
    const { data, error } = await sb
      .from("services")
      .select("title_fr,title_en,description_fr,description_en,is_published,created_at")
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur chargement services :", error);
      return;
    }

    if (!data || data.length === 0) {
      grid.innerHTML = "<p>Aucun service publié pour le moment.</p>";
      return;
    }
console.log("APRÈS VÉRIFICATION :", data.length);
    grid.innerHTML = data.map(service => `
      <article class="card">
        <h3>${escapeHtml(service[`title_${lang}`] || service.title_fr || "")}</h3>
        <p>${escapeHtml(service[`description_${lang}`] || service.description_fr || "")}</p>
      </article>
    `).join("");
  }
// CHARGER LES PROJETS PUBLICS
async function loadPublicProjects() {
  console.log("CHARGEMENT DES PROJETS KBEM");
  const grid = document.getElementById("projectsGrid");
  const emptyState = document.getElementById("projectsEmptyState");

  if (!grid) return;

  const { data, error } = await sb
    .from("projects")
    .select("title_fr,title_en,description_fr,description_en,image_url,is_published,created_at")
    .eq("is_published", true)
    .order("created_at", { ascending: false });
  console.log("PROJETS RÉCUPÉRÉS :", { data, error });

  if (error) {
    console.error("Erreur chargement projets :", error);
    return;
  }

  if (!data || data.length === 0) {
    grid.innerHTML = "";
    if (emptyState) emptyState.style.display = "block";
    return;
  }

  if (emptyState) emptyState.style.display = "none";
console.log("TITRE À AFFICHER :", data[0].title_fr);
  grid.innerHTML = data.map(project => `
   <article class="project-card">
     ${project.image_url ? `<img class="project-image" src="${escapeHtml(project.image_url)}" alt="${escapeHtml(project.title_fr || "Projet KBEM")}" style="width:100%;border-radius:10px;cursor:zoom-in;">` : ""}
      <h3>${escapeHtml(project[`title_${lang}`] || project.title_fr || "")}</h3>
      <p>${escapeHtml(project[`description_${lang}`] || project.description_fr || "")}</p>
    </article>
  `).join("");
  console.log("HTML DU PROJET :", grid.innerHTML);
}
  // Charger les services au démarrage
 if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    loadPublicServices();
    loadPublicProjects();
  });
} else {
  loadPublicServices();
  loadPublicProjects();
}

})();
// ===== KBEM PROJECT LIGHTBOX =====

document.addEventListener("click", function(e) {
  if (e.target.classList.contains("project-image")) {
    const overlay = document.createElement("div");

    overlay.id = "projectLightbox";
    overlay.innerHTML = `
      <button id="closeLightbox">&times;</button>
      <img src="${e.target.src}" alt="Projet KBEM">
    `;

    document.body.appendChild(overlay);

    overlay.addEventListener("click", function(event) {
      if (event.target === overlay || event.target.id === "closeLightbox") {
        overlay.remove();
      }
    });
  }
});

document.addEventListener("keydown", function(e) {
  if (e.key === "Escape") {
    document.getElementById("projectLightbox")?.remove();
  }
});
/* ===== KBEM PROJECT LIGHTBOX ===== */

#projectLightbox {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(3, 10, 22, 0.95);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 30px;
}

#projectLightbox img {
  max-width: 95%;
  max-height: 90vh;
  object-fit: contain;
  border-radius: 12px;
  box-shadow: 0 0 40px rgba(22, 119, 255, 0.25);
}

#closeLightbox {
  position: absolute;
  top: 20px;
  right: 30px;
  background: transparent;
  border: none;
  color: white;
  font-size: 45px;
  cursor: pointer;
}
