(() => {
  const cfg = window.RACKRDC_CONFIG || window.KBEM_CONFIG || {};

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
      loadPublicAboutItems();
loadPublicWhyChooseUs();
loadPublicTeam();
      loadPublicAboutSections();
      loadPublicPortfolio();
  loadPublicTechnologyLogos();
      loadPublicCompanyStats();
    });
  }

  // Menu mobile et tablette : ouverture/fermeture sur toutes les pages publiques.
  // Les identifiants diffèrent sur la page Academy.
  document.querySelectorAll(".topbar").forEach(topbar => {
    const menuBtn = topbar.querySelector(".menu");
    const nav = topbar.querySelector("nav");

    if (!menuBtn || !nav) return;

    menuBtn.addEventListener("click", () => {
      nav.classList.toggle("open");
    });

    // Après le choix d'une rubrique, refermer immédiatement le menu.
    nav.addEventListener("click", event => {
      const selectedLink = event.target.closest("a");
      if (!selectedLink) return;

      nav.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    });

    menuBtn.setAttribute("aria-expanded", nav.classList.contains("open") ? "true" : "false");
    menuBtn.addEventListener("click", () => {
      menuBtn.setAttribute("aria-expanded", nav.classList.contains("open") ? "true" : "false");
    });
  });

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

// Gestion du service personnalisé dans le devis
if (formId === "quoteForm") {
  if (data.service === "other") {
    data.service = (data.other_service || "").trim();

    if (!data.service) {
      status.textContent = "Veuillez préciser le service souhaité.";
      return;
    }
  }

  delete data.other_service;
}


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

  submitForm("quoteForm", "quote_requests", "quoteStatus");

  // Inscription à la newsletter (traitée côté serveur pour protéger les données).
  const newsletterForm = document.getElementById("newsletterForm");
  if (newsletterForm) {
    newsletterForm.addEventListener("submit", async event => {
      event.preventDefault();
      const status = document.getElementById("newsletterStatus");
      const button = newsletterForm.querySelector('button[type="submit"]');
      if (!sb) { status.textContent = "Configuration Supabase indisponible."; return; }
      const formData = new FormData(newsletterForm);
      const payload = {
        action: "subscribe",
        full_name: String(formData.get("full_name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        consent: formData.get("consent") === "true",
        website: String(formData.get("website") || "")
      };
      button.disabled = true;
      status.textContent = lang === "fr" ? "Enregistrement de votre abonnement..." : "Saving your subscription...";
      try {
        const { data, error } = await sb.functions.invoke("newsletter", { body: payload });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        status.textContent = data?.message || (lang === "fr" ? "Votre abonnement est confirmé. Merci !" : "Your subscription is confirmed. Thank you!");
        newsletterForm.reset();
      } catch (error) {
        status.textContent = error.message || (lang === "fr" ? "Impossible de confirmer l’abonnement." : "Unable to confirm your subscription.");
      } finally {
        button.disabled = false;
      }
    });
  }


  // Chargement dynamique des services depuis Supabase

// Chargement dynamique des services depuis Supabase
async function loadPublicServices() {
  const grid = document.getElementById("servicesGrid");
  const quoteService = document.getElementById("quoteService");
  const otherService = document.getElementById("otherQuoteService");

  if (!grid && !quoteService) return;

  if (!sb) {
    console.error("Configuration Supabase introuvable.");
    return;
  }

  const { data, error } = await sb
    .from("services")
    .select("title_fr,title_en,description_fr,description_en,image_url,is_published,created_at")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erreur chargement services :", error);
    return;
  }

  // Afficher les services sur le site
  if (grid) {
    if (!data || data.length === 0) {
      grid.innerHTML = "<p>Aucun service publié pour le moment.</p>";
    } else {
      grid.innerHTML = data.map(service => `
        <article class="card service-public-card">
          ${service.image_url ? `<img class="service-public-image" src="${escapeHtml(service.image_url)}" alt="${escapeHtml(service[`title_${lang}`] || service.title_fr || "Service RACKRDC")}" loading="lazy">` : ""}
          <div class="service-public-info">
            <h3>${escapeHtml(service[`title_${lang}`] || service.title_fr || "")}</h3>
            <button type="button" class="service-description-toggle" aria-expanded="false">
              <span>${lang === "fr" ? "Voir la description" : "View description"}</span>
              <span class="team-journey-arrow">⌄</span>
            </button>
            <div class="service-description-content" hidden>
              <p>${escapeHtml(service[`description_${lang}`] || service.description_fr || (lang === "fr" ? "Description à venir." : "Description coming soon."))}</p>
            </div>
          </div>
        </article>
      `).join("");
    }
  }

  // Remplir la liste déroulante du devis
  if (quoteService) {
    quoteService.innerHTML = `
      <option value="">${lang === "fr" ? "Sélectionnez un service" : "Select a service"}</option>
    `;

    (data || []).forEach(service => {
      const title = service[`title_${lang}`] || service.title_fr || "";

      const option = document.createElement("option");
      option.value = title;
      option.textContent = title;

      quoteService.appendChild(option);
    });

    const otherOption = document.createElement("option");
    otherOption.value = "other";
    otherOption.textContent = lang === "fr" ? "Autre service" : "Other service";
    quoteService.appendChild(otherOption);

    // Afficher ou masquer le champ Autre service
    if (!quoteService.dataset.listenerAdded) {
      quoteService.addEventListener("change", () => {
        const isOther = quoteService.value === "other";

        otherService.hidden = !isOther;
        otherService.required = isOther;

        if (!isOther) {
          otherService.value = "";
        }
      });

      quoteService.dataset.listenerAdded = "true";
    }
  }
}

// CHARGER LES PROJETS PUBLICS
async function loadPublicProjects() {
  console.log("CHARGEMENT DES PROJETS RACKRDC");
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
     ${project.image_url ? `<img class="project-image" src="${escapeHtml(project.image_url)}" alt="${escapeHtml(project.title_fr || "Projet RACKRDC")}" style="width:100%;border-radius:10px;cursor:zoom-in;">` : ""}
      <h3>${escapeHtml(project[`title_${lang}`] || project.title_fr || "")}</h3>
      <p>${escapeHtml(project[`description_${lang}`] || project.description_fr || "")}</p>
    </article>
  `).join("");
  console.log("HTML DU PROJET :", grid.innerHTML);
  }
  // ===== CHARGER LES MEMBRES DE L'EQUIPE =====


async function loadPublicTeam() {
  console.log("CHARGEMENT DE L'EQUIPE RACKRDC");
  if (!sb) return;

  const coverTargets = document.querySelectorAll("[data-team-cover]");
  if (coverTargets.length) {
    const { data: settings, error: settingsError } = await sb
      .from("company_settings")
      .select("team_cover_url")
      .eq("id", 1)
      .maybeSingle();
    if (settingsError) console.error("Erreur image de présentation de l'équipe :", settingsError);
    const coverUrl = settings?.team_cover_url || "";
    coverTargets.forEach(image => {
      image.hidden = !coverUrl;
      image.src = coverUrl;
    });
    document.querySelectorAll("[data-team-cover-fallback]").forEach(fallback => {
      fallback.hidden = Boolean(coverUrl);
    });
  }

  const grid = document.getElementById("teamGrid");
  if (!grid) return;
  const { data, error } = await sb
    .from("team_members")
    .select("full_name,position_fr,position_en,bio_fr,bio_en,expertise_fr,expertise_en,photo_url,linkedin_url,display_order,is_published")
    .eq("is_published", true)
    .order("display_order", { ascending: true });

  console.log("MEMBRES RECUPERES :", { data, error });

  if (error) {
    console.error("Erreur chargement équipe :", error);
    return;
  }

  if (!data || data.length === 0) {
    grid.innerHTML = "";
    return;
  }

  grid.innerHTML = data.map((member, index) => `
    <article class="team-card">

      ${member.photo_url ? `
        <img class="team-photo"
             src="${escapeHtml(member.photo_url)}"
             alt="${escapeHtml(member.full_name)}">
      ` : ""}

      <div class="team-info">
        <h3>${escapeHtml(member.full_name)}</h3>

        <p class="team-position">
          ${escapeHtml(member[`position_${lang}`] || member.position_fr || "")}
        </p>

        <button type="button"
                class="team-journey-toggle"
                aria-expanded="false"
                data-team-index="${index}">
          <span>${lang === "fr" ? "Voir le parcours" : "View profile"}</span>
          <span class="team-journey-arrow">⌄</span>
        </button>

        <div class="team-journey-content" hidden>
          <h4>${lang === "fr" ? "Parcours professionnel" : "Professional background"}</h4>
          <p>${escapeHtml(member[`bio_${lang}`] || member.bio_fr || "")}</p>

          <h4>${lang === "fr" ? "Domaines d'expertise" : "Areas of expertise"}</h4>
          <p>${escapeHtml(member[`expertise_${lang}`] || member.expertise_fr || "")}</p>

          ${member.linkedin_url ? `
            <a class="team-linkedin"
               href="${escapeHtml(member.linkedin_url)}"
               target="_blank"
               rel="noopener noreferrer">LinkedIn</a>
          ` : ""}
        </div>
      </div>
    </article>
  `).join("");
}



// OUVRIR / FERMER LA DESCRIPTION D'UN SERVICE
document.addEventListener("click", event => {
  const button = event.target.closest(".service-description-toggle");
  if (!button) return;
  const content = button.nextElementSibling;
  if (!content) return;
  const isOpen = button.getAttribute("aria-expanded") === "true";
  content.hidden = isOpen;
  button.setAttribute("aria-expanded", String(!isOpen));
  button.querySelector("span:first-child").textContent = isOpen
    ? (lang === "fr" ? "Voir la description" : "View description")
    : (lang === "fr" ? "Fermer la description" : "Close description");
  button.querySelector(".team-journey-arrow").textContent = isOpen ? "⌄" : "⌃";
});

// OUVRIR / FERMER LE PARCOURS D'UN MEMBRE
document.addEventListener("click", event => {
  const button = event.target.closest(".team-journey-toggle");
  if (!button) return;

  const content = button.nextElementSibling;
  if (!content) return;

  const isOpen = button.getAttribute("aria-expanded") === "true";

  content.hidden = isOpen;
  button.setAttribute("aria-expanded", String(!isOpen));

  button.querySelector("span:first-child").textContent =
    isOpen
      ? (lang === "fr" ? "Voir le parcours" : "View profile")
      : (lang === "fr" ? "Fermer le parcours" : "Close profile");

  button.querySelector(".team-journey-arrow").textContent =
    isOpen ? "⌄" : "⌃";
});



  
  // ===== CHARGER LES VALEURS ET OBJECTIFS =====

async function loadPublicAboutItems() {
  if (!sb) return;

  const { data, error } = await sb
    .from("about_items")
    .select("*")
    .eq("is_published", true)
    .order("display_order", { ascending: true });

  if (error) {
    console.error("Erreur chargement valeurs et objectifs :", error);
    return;
  }

  const valuesGrid = document.getElementById("valuesGrid");
  const objectivesGrid = document.getElementById("objectivesGrid");

  if (valuesGrid) {
    const values = data.filter(item => item.category === "value");

    valuesGrid.innerHTML = values.map((item, index) => `
      <article class="value-card">
        <span class="value-number">${String(index + 1).padStart(2, "0")}</span>
        <h3>${escapeHtml(item[`title_${lang}`] || item.title_fr || "")}</h3>
        <p>${escapeHtml(item[`description_${lang}`] || item.description_fr || "")}</p>
      </article>
    `).join("");
  }

  if (objectivesGrid) {
    const objectives = data.filter(item => item.category === "objective");

    objectivesGrid.innerHTML = objectives.map((item, index) => `
      <article class="objective-card">
        <span>${String(index + 1).padStart(2, "0")}</span>
        <h3>${escapeHtml(item[`title_${lang}`] || item.title_fr || "")}</h3>
        <p>${escapeHtml(item[`description_${lang}`] || item.description_fr || "")}</p>
      </article>
    `).join("");
  }
}
// ===== CHARGER POURQUOI NOUS CHOISIR =====

async function loadPublicWhyChooseUs() {
  if (!sb) return;

  const list = document.getElementById("whyChooseUsList");
  if (!list) return;

  const { data, error } = await sb
    .from("why_choose_us")
    .select("*")
    .eq("is_published", true)
    .order("display_order", { ascending: true });

  if (error) {
    console.error("Erreur chargement Pourquoi nous choisir :", error);
    return;
  }

  if (!data || data.length === 0) {
    list.innerHTML = "";
    return;
  }

  list.innerHTML = data.map(item => `
    <div class="why-item">
      <button type="button" class="why-question">
        <span class="why-icon">✦</span>
        <span>${escapeHtml(item[`title_${lang}`] || item.title_fr || "")}</span>
        <span class="why-arrow">+</span>
      </button>
      <div class="why-answer">
        <p>${escapeHtml(item[`description_${lang}`] || item.description_fr || "")}</p>
      </div>
    </div>
  `).join("");
}

  // ===== CHARGER QUI SOMMES-NOUS, VISION ET MISSION =====

async function loadPublicAboutSections() {
  if (!sb) return;

  const { data, error } = await sb
    .from("about_sections")
    .select("*");

  if (error) {
    console.error("Erreur chargement présentation :", error);
    return;
  }

  if (!data) return;

  // QUI SOMMES-NOUS
  const who = data.find(item => item.section_key === "who_we_are");
  const whoContainer = document.getElementById("aboutWhoContent");

  if (who && whoContainer) {
    whoContainer.innerHTML = `
      <h3>${escapeHtml(who[`title_${lang}`] || who.title_fr || "")}</h3>
      <p>${escapeHtml(who[`content_${lang}`] || who.content_fr || "")}</p>
    `;
  }

  // VISION ET MISSION
  const container = document.getElementById("visionMissionContent");

  if (container) {
    const vision = data.find(item => item.section_key === "vision");
    const mission = data.find(item => item.section_key === "mission");

    container.innerHTML = `
      ${vision ? `
        <article class="card">
          <h3>${escapeHtml(vision[`title_${lang}`] || vision.title_fr || "")}</h3>
          <p>${escapeHtml(vision[`content_${lang}`] || vision.content_fr || "")}</p>
        </article>
      ` : ""}

      ${mission ? `
        <article class="card">
          <h3>${escapeHtml(mission[`title_${lang}`] || mission.title_fr || "")}</h3>
          <p>${escapeHtml(mission[`content_${lang}`] || mission.content_fr || "")}</p>
        </article>
      ` : ""}
    `;
  }
}
  

  // ===== STATISTIQUES PUBLIQUES MODIFIABLES =====
  async function loadPublicCompanyStats() {
    const grid = document.getElementById("kbemCompanyStatsGrid");
    if (!grid || !sb) return;
    const { data, error } = await sb.from("company_stats")
      .select("label_fr,label_en,value,display_order")
      .eq("is_published", true).order("display_order", { ascending: true });
    if (error) { console.error("Erreur chargement statistiques RACKRDC :", error); grid.innerHTML = ""; return; }
    if (!data || !data.length) { grid.innerHTML = ""; return; }
    const locale = lang === "fr" ? "fr-FR" : "en-US";
    grid.innerHTML = data.map((item, index) => {
      const label = lang === "fr" ? item.label_fr : (item.label_en || item.label_fr);
      const target = Math.max(0, Number(item.value) || 0);
      return '<article class="kbem-stat-card" style="--stat-delay:' + (index * 110) + 'ms">' +
        '<span class="kbem-stat-icon" aria-hidden="true"><i class="fa-solid fa-chart-line"></i></span>' +
        '<b class="kbem-stat-number" data-target="' + target + '">0</b>' +
        '<span class="kbem-stat-label">' + escapeHtml(label) + '</span>' +
        '<span class="kbem-stat-glow" aria-hidden="true"></span></article>';
    }).join("");

    const animateCard = card => {
      if (card.classList.contains("is-visible")) return;
      card.classList.add("is-visible");
      const counter = card.querySelector(".kbem-stat-number");
      const target = Math.max(0, Number(counter.dataset.target) || 0);
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        counter.textContent = target.toLocaleString(locale);
        return;
      }
      const duration = 1900, start = performance.now();
      const tick = now => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        counter.textContent = Math.round(target * eased).toLocaleString(locale);
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            animateCard(entry.target);
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.22 });
      grid.querySelectorAll(".kbem-stat-card").forEach(card => observer.observe(card));
    } else {
      grid.querySelectorAll(".kbem-stat-card").forEach((card, index) => {
        window.setTimeout(() => animateCard(card), index * 110);
      });
    }
  }

// ===== CHARGER LES COORDONNEES PUBLIQUES DE L'ENTREPRISE =====
async function loadPublicCompanySettings() {
  if (!sb) return;
  // Le logo doit être chargé sur toutes les pages, même celles sans bloc de coordonnées.
  document.querySelectorAll(".brand-logo").forEach(img => { img.src = "assets/rackrdc-logo.svg"; });
  const { data, error } = await sb.from("company_settings")
    .select("address,email,phone,secondary_phone,whatsapp,opening_hours,logo_url,social_links")
    .eq("id", 1).maybeSingle();
  if (error) {
    console.error("Erreur chargement coordonnées RACKRDC :", error);
    const addressEl = document.getElementById("publicCompanyAddress");
    if (addressEl) addressEl.textContent = "Coordonnées momentanément indisponibles.";
    return;
  }
  if (data?.logo_url) {
    document.querySelectorAll(".brand-logo").forEach(img => { img.src = data.logo_url; });
  }
  renderPublicSocialLinks(data?.social_links);

  // Bouton WhatsApp flottant, alimenté par le numéro modifiable dans l'administration.
  const floatingWhatsappNumber = String(data?.whatsapp || "").replace(/[^0-9]/g, "");
  let floatingWhatsapp = document.getElementById("kbemFloatingWhatsapp");
  if (floatingWhatsappNumber) {
    if (!floatingWhatsapp) {
      floatingWhatsapp = document.createElement("a");
      floatingWhatsapp.id = "kbemFloatingWhatsapp";
      floatingWhatsapp.className = "kbem-floating-whatsapp";
      floatingWhatsapp.setAttribute("aria-label", "Contacter RACKRDC sur WhatsApp");
      floatingWhatsapp.setAttribute("title", "Discuter avec RACKRDC sur WhatsApp");
      floatingWhatsapp.target = "_blank";
      floatingWhatsapp.rel = "noopener noreferrer";
      floatingWhatsapp.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.02 3C8.86 3 3.04 8.8 3.04 15.94c0 2.28.6 4.5 1.75 6.47L3 29l6.78-1.77a13 13 0 0 0 6.23 1.58h.01c7.15 0 12.97-5.81 12.98-12.96A12.9 12.9 0 0 0 25.2 6.6 12.9 12.9 0 0 0 16.02 3Zm0 23.6h-.01a10.8 10.8 0 0 1-5.5-1.5l-.4-.24-4.02 1.05 1.07-3.91-.26-.41a10.72 10.72 0 0 1-1.65-5.65c0-5.93 4.83-10.76 10.78-10.76 2.88 0 5.58 1.12 7.61 3.16a10.7 10.7 0 0 1 3.15 7.62c0 5.94-4.84 10.76-10.77 10.76Zm5.9-8.06c-.32-.16-1.9-.94-2.2-1.05-.3-.11-.51-.16-.73.16-.21.32-.84 1.05-1.03 1.26-.19.21-.38.24-.7.08-.32-.16-1.35-.5-2.57-1.6-.95-.84-1.6-1.88-1.79-2.2-.19-.32-.02-.49.14-.65.14-.14.32-.38.48-.57.16-.19.21-.32.32-.54.11-.21.05-.4-.03-.56-.08-.16-.73-1.75-1-2.4-.26-.63-.53-.54-.73-.55h-.62c-.21 0-.56.08-.86.4-.3.32-1.12 1.1-1.12 2.68 0 1.58 1.15 3.1 1.31 3.31.16.21 2.26 3.45 5.48 4.84.77.33 1.37.53 1.84.68.77.24 1.47.2 2.02.12.62-.1 1.9-.78 2.17-1.53.27-.75.27-1.4.19-1.53-.08-.13-.29-.21-.61-.37Z"/></svg>';
      document.body.appendChild(floatingWhatsapp);
    }
    let whatsappConfig = data?.social_links || {};
    if (typeof whatsappConfig === "string") { try { whatsappConfig = JSON.parse(whatsappConfig); } catch { whatsappConfig = {}; } }
    const activeWhatsappMessage = Array.isArray(whatsappConfig?.whatsapp_messages)
      ? whatsappConfig.whatsapp_messages.find(item => item && item.is_active && item.message)
      : null;
    const greeting = activeWhatsappMessage?.message || "Bonjour RACKRDC, je souhaite obtenir des informations sur vos services.";
    floatingWhatsapp.href = "https://wa.me/" + floatingWhatsappNumber + "?text=" + encodeURIComponent(greeting);
    floatingWhatsapp.hidden = false;
  } else if (floatingWhatsapp) {
    floatingWhatsapp.remove();
  }
  const addressEl = document.getElementById("publicCompanyAddress");
  if (!data) {
    if (addressEl) addressEl.textContent = "Coordonnées non renseignées.";
    return;
  }
  // L'adresse peut ne pas être affichée dans la page ; cela ne doit pas
  // empêcher le chargement du téléphone, des horaires et des autres coordonnées.
  if (addressEl) addressEl.textContent = data.address || "Adresse non renseignée.";
  const emailEl = document.getElementById("publicCompanyEmail");
  if (emailEl) {
    const email = data.email || "";
    emailEl.textContent = email || "E-mail non renseigné";
    emailEl.href = email ? "mailto:" + email : "#";
  }
  const phoneEl = document.getElementById("publicCompanyPhone");
  if (phoneEl) phoneEl.textContent = data.phone || "Non renseigné";
  const secondaryRow = document.getElementById("publicCompanySecondaryPhoneRow");
  const secondaryEl = document.getElementById("publicCompanySecondaryPhone");
  if (secondaryRow && secondaryEl) {
    secondaryRow.hidden = !data.secondary_phone;
    secondaryEl.textContent = data.secondary_phone || "";
  }
  const whatsappRow = document.getElementById("publicCompanyWhatsappRow");
  const whatsappEl = document.getElementById("publicCompanyWhatsapp");
  if (whatsappRow && whatsappEl) {
    const number = String(data.whatsapp || "").replace(/[^0-9]/g, "");
    whatsappRow.hidden = !number;
    whatsappEl.textContent = data.whatsapp || "";
    whatsappEl.href = number ? "https://wa.me/" + number : "#";
  }
  const hoursEl = document.getElementById("publicCompanyOpeningHours");
  if (hoursEl) hoursEl.textContent = data.opening_hours || "Non renseigné";
  const footerAddress = document.getElementById("footerCompanyAddress");
  if (footerAddress) footerAddress.textContent = data.address || "Adresse non renseignée.";
  const footerEmail = document.getElementById("footerCompanyEmail");
  if (footerEmail) {
    footerEmail.textContent = data.email || "E-mail non renseigné";
    footerEmail.href = data.email ? "mailto:" + data.email : "#";
  }
  const footerPhone = document.getElementById("footerCompanyPhone");
  if (footerPhone) footerPhone.textContent = data.phone || "Non renseigné";
  const footerHours = document.getElementById("footerCompanyHours");
  if (footerHours) footerHours.textContent = data.opening_hours || "Non renseigné";
  const footerWhatsappRow = document.getElementById("footerCompanyWhatsappRow");
  const footerWhatsapp = document.getElementById("footerCompanyWhatsapp");
  if (footerWhatsappRow && footerWhatsapp) {
    const footerNumber = String(data.whatsapp || "").replace(/[^0-9]/g, "");
    footerWhatsappRow.hidden = !footerNumber;
    footerWhatsapp.textContent = data.whatsapp || "";
    footerWhatsapp.href = footerNumber ? "https://wa.me/" + footerNumber : "#";
  }
}



  // ===== LIENS DES RESEAUX SOCIAUX DANS LE PIED DE PAGE =====
  function renderPublicSocialLinks(rawLinks) {
   const containers = document.querySelectorAll("[data-kbem-social-links]");
   if (!containers.length) return;
   let links = rawLinks || {};
   if (typeof links === "string") { try { links = JSON.parse(links); } catch { links = []; } }
   const legacyNames = {
     whatsapp_channel: "Chaîne WhatsApp", facebook: "Facebook", instagram: "Instagram",
     linkedin: "LinkedIn", x: "X", youtube: "YouTube", gmail: "Gmail"
   };
   const socialItems = Array.isArray(links) ? links : (Array.isArray(links?.items) ? links.items : []);
   const published = socialItems.filter(item => item && item.is_published && item.url).sort((a,b) => (a.display_order || 0) - (b.display_order || 0));
   containers.forEach(container => {
     container.innerHTML = published.map(item => {
       const name = String(item.name || legacyNames[item.platform] || item.platform || "Réseau social");
       let logo = item.logo_url || "";
       if (!logo) {
         try {
           const domain = item.platform === "gmail" ? "gmail.com" : new URL(item.url).hostname;
           logo = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(domain) + "&sz=128";
         } catch {}
       }
       const href = item.platform === "gmail" ? "mailto:" + String(item.url).replace(/^mailto:/i, "") : item.url;
       const target = item.platform === "gmail" ? "" : ' target="_blank" rel="noopener noreferrer"';
       const safeClass = String(item.platform || "custom").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
       return '<a class="kbem-social-link kbem-social-' + safeClass + '" href="' + escapeHtml(href) + '"' + target + ' aria-label="' + escapeHtml(name) + '" title="' + escapeHtml(name) + '"><span aria-hidden="true">' + (logo ? '<img src="' + escapeHtml(logo) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '↗') + '</span><small>' + escapeHtml(name) + '</small></a>';
     }).join("");
   const section = container.closest(".kbem-footer-social");
      if (section) section.hidden = !published.length;
    });
  }

  // ===== PAGE DEDIEE AUX REALISATIONS =====
  let portfolioProjects = [];
  let portfolioCategories = [];
  let portfolioFilter = "all";

  function animatePortfolioCounter(element, target) {
    const duration = 850;
    const start = performance.now();
    const update = now => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
  }

  const securityFallback = "https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=900&q=80";
  const deploymentFallback = "https://images.unsplash.com/photo-1551703599-6b3e8379aa8b?auto=format&fit=crop&w=900&q=80";

  function renderPortfolioProjects() {
    const grid = document.getElementById("portfolioProjectsGrid");
    const empty = document.getElementById("portfolioEmpty");
    const filters = document.getElementById("portfolioFilters");
    if (!grid || !filters) return;

    const roots = portfolioCategories.filter(item => !item.parent_id);
    const children = portfolioCategories.filter(item => item.parent_id);
    const categoryById = new Map(portfolioCategories.map(item => [item.id, item]));
    const rootById = new Map(roots.map(item => [item.id, item]));
    const visible = portfolioProjects.filter(project => {
      if (portfolioFilter === "all") return true;
      const sub = categoryById.get(project.category_id);
      return !!sub && sub.parent_id === portfolioFilter;
    });

    filters.innerHTML = '<button type="button" class="portfolio-filter ' + (portfolioFilter === "all" ? "active" : "") + '" data-portfolio-filter="all" data-fr="Toutes les réalisations" data-en="All projects">' + (lang === "fr" ? "Toutes les réalisations" : "All projects") + '</button>' +
      roots.map(root => '<button type="button" class="portfolio-filter ' + (portfolioFilter === root.id ? "active" : "") + '" data-portfolio-filter="' + escapeHtml(root.id) + '">' + escapeHtml(root["name_" + lang] || root.name_fr) + '</button>').join("");

    filters.querySelectorAll("[data-portfolio-filter]").forEach(button => {
      button.addEventListener("click", () => {
        portfolioFilter = button.dataset.portfolioFilter;
        renderPortfolioProjects();
      });
    });

    if (!visible.length) {
      grid.innerHTML = "";
      if (empty) {
        empty.hidden = false;
        empty.textContent = lang === "fr" ? "Aucune réalisation publiée dans cette catégorie pour le moment." : "No published projects in this category yet.";
      }
      return;
    }
    if (empty) empty.hidden = true;

    const fallback = "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=80";
    grid.innerHTML = visible.map(project => {
      const sub = categoryById.get(project.category_id);
      const root = sub ? rootById.get(sub.parent_id) : null;
      const categoryName = root ? (root["name_" + lang] || root.name_fr) : (lang === "fr" ? "Réalisation RACKRDC" : "RACKRDC project");
      const subName = sub ? (sub["name_" + lang] || sub.name_fr) : "";
      const title = project["title_" + lang] || project.title_fr || project.title || "";
      const description = project["description_" + lang] || project.description_fr || "";
      const image = project.image_url || (root && root.slug === "securite-deploiement" ? securityFallback : deploymentFallback);
      const location = project.location ? '<span class="portfolio-project-location">⌖ ' + escapeHtml(project.location) + '</span>' : "";
      return '<article class="portfolio-project-card"><img src="' + escapeHtml(image) + '" alt="' + escapeHtml(title) + '" loading="lazy"><div class="portfolio-project-copy"><div class="portfolio-project-meta"><span>' + escapeHtml(categoryName) + '</span>' + (subName ? '<span>' + escapeHtml(subName) + '</span>' : "") + '</div><h3>' + escapeHtml(title) + '</h3><p>' + escapeHtml(description) + '</p>' + location + '</div></article>';
    }).join("");
  }

  async function loadPublicPortfolio() {
    const categoryContainer = document.getElementById("portfolioCategoryCards");
    const projectContainer = document.getElementById("portfolioProjectsGrid");
    if (!categoryContainer && !projectContainer) return;
    if (!sb) return;

    const [categoryResult, projectResult] = await Promise.all([
      sb.from("project_categories").select("id,parent_id,name_fr,name_en,slug,display_order").eq("is_active", true).order("display_order", { ascending: true }),
      sb.from("projects").select("id,title,title_fr,title_en,description_fr,description_en,image_url,category_id,location,completed_at,created_at").eq("is_published", true).order("created_at", { ascending: false })
    ]);
    if (categoryResult.error) {
      console.error("Erreur catégories réalisations :", categoryResult.error);
      if (categoryContainer) categoryContainer.innerHTML = '<p class="portfolio-loading">Impossible de charger les catégories.</p>';
      return;
    }
    if (projectResult.error) {
      console.error("Erreur réalisations :", projectResult.error);
      if (projectContainer) projectContainer.innerHTML = '<p class="portfolio-loading">Impossible de charger les réalisations.</p>';
      return;
    }

    portfolioCategories = categoryResult.data || [];
    const roots = portfolioCategories.filter(item => !item.parent_id);
    const children = portfolioCategories.filter(item => item.parent_id);
    const activeSectionIds = new Set(children
      .filter(section => roots.some(root => root.id === section.parent_id))
      .map(section => section.id));
    portfolioProjects = (projectResult.data || []).filter(project => activeSectionIds.has(project.category_id));
    const total = portfolioProjects.length;
    const counts = new Map();
    roots.forEach(root => {
      const sectionIds = children.filter(child => child.parent_id === root.id).map(child => child.id);
      counts.set(root.id, portfolioProjects.filter(project => sectionIds.includes(project.category_id)).length);
    });

    document.querySelectorAll("[data-count]").forEach(element => {
      const key = element.dataset.count;
      const slug = key === "security" ? "securite-deploiement" : "installation-connectivite";
      const legacyRoot = roots.find(item => item.slug === slug);
      const value = key === "total" ? total : (legacyRoot ? (counts.get(legacyRoot.id) || 0) : total);
      animatePortfolioCounter(element, value);
    });

    if (categoryContainer) {
      categoryContainer.innerHTML = roots.map(root => {
        const name = root["name_" + lang] || root.name_fr;
        const subcats = children.filter(child => child.parent_id === root.id);
        const count = counts.get(root.id) || 0;
        const countText = lang === "fr" ? count + " réalisation(s) publiée(s)" : count + " published project(s)";
        const description = lang === "fr"
          ? "Découvrez nos interventions et solutions réalisées dans le domaine " + name + "."
          : "Discover our projects and solutions delivered in " + name + ".";
        return '<article class="portfolio-category-card"><div><h3>' + escapeHtml(name) + '</h3><p>' + escapeHtml(description) + '</p><span class="portfolio-category-count">' + escapeHtml(countText) + '</span><p class="portfolio-card-action">' + escapeHtml(subcats.map(x => x["name_" + lang] || x.name_fr).join(" • ")) + '</p><button type="button" class="btn small" data-category-open="' + escapeHtml(root.id) + '">' + (lang === "fr" ? "Voir les réalisations" : "View projects") + '</button></div></article>';
      }).join("");
      categoryContainer.querySelectorAll("[data-category-open]").forEach(button => {
        button.addEventListener("click", () => {
          portfolioFilter = button.dataset.categoryOpen;
          renderPortfolioProjects();
          document.getElementById("portfolio-projects")?.scrollIntoView({ behavior: "smooth" });
        });
      });
    }
    renderPortfolioProjects();
  }

  // ===== BANDE DEFILANTE DES TECHNOLOGIES MAITRISEES =====
  async function loadPublicTechnologyLogos() {
    const track = document.getElementById("portfolioTechTrack");
    if (!track || !sb) return;
    const { data, error } = await sb.from("technology_logos")
      .select("id,name,image_url,display_order")
      .eq("is_published", true)
      .order("display_order", { ascending: true });
    if (error) {
      console.error("Erreur logos technologiques :", error);
      track.innerHTML = '<p class="portfolio-loading">Impossible de charger les technologies.</p>';
      return;
    }
    if (!data || !data.length) {
      track.innerHTML = '<p class="portfolio-loading">Les technologies seront bientôt affichées.</p>';
      return;
    }
    const group = () => '<div class="portfolio-tech-group">' + data.map(item => {
      const image = item.image_url ? '<img src="' + escapeHtml(item.image_url) + '" alt="' + escapeHtml(item.name) + '" loading="lazy">' : '';
      return '<div class="portfolio-tech-logo' + (image ? '' : ' no-image') + '">' + image + '<span>' + escapeHtml(item.name) + '</span></div>';
    }).join("") + '</div>';
    track.innerHTML = group() + group().replace('class="portfolio-tech-group"', 'class="portfolio-tech-group" aria-hidden="true"');
    track.querySelectorAll(".portfolio-tech-logo img").forEach(image => image.addEventListener("error", () => {
      image.hidden = true;
      image.parentElement.classList.add("no-image");
    }));
  }

  // Charger les contenus publics au démarrage
function initPublicContent() {
  loadPublicCompanySettings();
  loadPublicCompanyStats();
  loadPublicServices();
  loadPublicProjects();
  loadPublicPortfolio();
  loadPublicTechnologyLogos();
  loadPublicTeam();
    loadPublicAboutItems();
  loadPublicWhyChooseUs();
    loadPublicAboutSections();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPublicContent);
} else {
  initPublicContent();
}
})();
// ===== RACKRDC PROJECT LIGHTBOX =====

let currentProjectIndex = 0;

document.addEventListener("click", function(e) {

  if (e.target.classList.contains("project-image")) {

    const images = Array.from(
      document.querySelectorAll("#projectsGrid .project-image")
    );

    currentProjectIndex = images.indexOf(e.target);

    const overlay = document.createElement("div");
    overlay.id = "projectLightbox";

  
    overlay.innerHTML = `
  <button id="closeLightbox">&times;</button>
  <button id="prevProject">&#10094;</button>

  <div class="lightbox-content">
    <img id="lightboxImage" src="" alt="Projet RACKRDC">

    <div id="lightboxInfo">
      <h3 id="lightboxTitle"></h3>
      <p id="lightboxCounter"></p>
    </div>
  </div>

  <button id="nextProject">&#10095;</button>
`;

  
    document.body.appendChild(overlay);

    function showProject(index) {
      if (index < 0) {
        currentProjectIndex = images.length - 1;
      } else if (index >= images.length) {
        currentProjectIndex = 0;
      } else {
        currentProjectIndex = index;
      }

      const img = images[currentProjectIndex];

      document.getElementById("lightboxImage").src = img.src;
      document.getElementById("lightboxImage").alt = img.alt;
      document.getElementById("lightboxTitle").textContent = img.alt;
document.getElementById("lightboxCounter").textContent =
  `${currentProjectIndex + 1} / ${images.length}`;
    }

    showProject(currentProjectIndex);

    overlay.addEventListener("click", function(event) {

      if (
        event.target === overlay ||
        event.target.id === "closeLightbox"
      ) {
        overlay.remove();
      }

      if (event.target.id === "prevProject") {
        showProject(currentProjectIndex - 1);
      }

      if (event.target.id === "nextProject") {
        showProject(currentProjectIndex + 1);
      }

    });
  }
});

document.addEventListener("keydown", function(e) {

  const overlay = document.getElementById("projectLightbox");

  if (!overlay) return;

  if (e.key === "Escape") {
    overlay.remove();
  }

  if (e.key === "ArrowLeft") {
    document.getElementById("prevProject").click();
  }

  if (e.key === "ArrowRight") {
    document.getElementById("nextProject").click();
  }

});
// ===== RACKRDC WHY CHOOSE US ACCORDION =====

document.addEventListener("click", event => {
  const button = event.target.closest(".why-question");
  if (!button) return;

  const currentItem = button.closest(".why-item");
  if (!currentItem) return;

  const isAlreadyOpen = currentItem.classList.contains("active");

  document.querySelectorAll(".why-item").forEach(item => {
    item.classList.remove("active");
  });

  if (!isAlreadyOpen) {
    currentItem.classList.add("active");
  }
});
