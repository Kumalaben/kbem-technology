
(() => {
  // ===== CONNEXION SUPABASE =====
  const cfg = window.KBEM_CONFIG || {};

  const ready =
    typeof cfg.SUPABASE_URL === "string" &&
    typeof cfg.SUPABASE_ANON_KEY === "string";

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

  function formatDate(value) {
    if (!value) return lang === "fr" ? "À préciser" : "To be announced";

    return new Date(value + "T00:00:00").toLocaleDateString(
      lang === "fr" ? "fr-FR" : "en-GB",
      { day: "numeric", month: "long", year: "numeric" }
    );
  }

 
function renderCourse(course) {
  const title = course[`title_${lang}`] || course.title_fr || "";
  const description = course[`description_${lang}`] || course.description_fr || "";
  const category = course[`category_${lang}`] || course.category_fr || "";
  const duration = course[`duration_${lang}`] || course.duration_fr || "";
  const level = course[`level_${lang}`] || course.level_fr || "";
  const paymentTerms = course[`payment_terms_${lang}`] || course.payment_terms_fr || "";

  const statusLabel = {
    upcoming: lang === "fr" ? "À venir" : "Upcoming",
    ongoing: lang === "fr" ? "En cours" : "Ongoing",
    completed: lang === "fr" ? "Terminée" : "Completed",
    cancelled: lang === "fr" ? "Annulée" : "Cancelled"
  };

  return `
    <details class="academy-course-card">

      <summary class="academy-course-summary">

        ${course.image_url ? `
          <img class="academy-course-image"
               src="${escapeHtml(course.image_url)}"
               alt="${escapeHtml(title)}">
        ` : ""}

        <div class="academy-course-heading">
          <span class="academy-course-status">
            ${statusLabel[course.status] || ""}
          </span>

          <h3>${escapeHtml(title)}</h3>

          <span class="academy-course-toggle">
            <span class="closed-label">
              ${lang === "fr" ? "Voir les détails +" : "View details +"}
            </span>
            <span class="open-label">
              ${lang === "fr" ? "Masquer les détails −" : "Hide details −"}
            </span>
          </span>
        </div>

      </summary>

      <div class="academy-course-info">

        <p>${escapeHtml(description)}</p>

        ${category ? `<p><strong>${lang === "fr" ? "Domaine" : "Category"} :</strong> ${escapeHtml(category)}</p>` : ""}

        <p><strong>${lang === "fr" ? "Début" : "Start"} :</strong> ${formatDate(course.start_date)}</p>

        <p><strong>${lang === "fr" ? "Fin" : "End"} :</strong> ${formatDate(course.end_date)}</p>

        ${duration ? `<p><strong>${lang === "fr" ? "Durée" : "Duration"} :</strong> ${escapeHtml(duration)}</p>` : ""}

        ${level ? `<p><strong>${lang === "fr" ? "Niveau" : "Level"} :</strong> ${escapeHtml(level)}</p>` : ""}

        <p><strong>${lang === "fr" ? "Prix" : "Price"} :</strong> ${Number(course.price || 0).toLocaleString()} ${escapeHtml(course.currency || "USD")}</p>

        ${paymentTerms ? `<p><strong>${lang === "fr" ? "Paiement" : "Payment"} :</strong> ${escapeHtml(paymentTerms)}</p>` : ""}
<button type="button"
        class="academy-register-btn"
        data-course-id="${course.id}">
  ${lang === "fr" ? "S'inscrire à cette formation" : "Register for this training"}
</button>
      </div>
    </details>
  `;
}


  // ===== CHARGEMENT DES FORMATIONS =====
  async function loadAcademyCourses() {
    const grid = document.getElementById("academyGrid");
    const archives = document.getElementById("academyArchives");

    if (!sb) {
      if (grid) grid.textContent = "Configuration Supabase introuvable.";
      return;
    }

    const { data, error } = await sb
      .from("academy_courses")
      .select("*")
      .eq("is_published", true)
      .order("display_order", { ascending: true });

    if (error) {
      console.error("Erreur chargement formations :", error);
      if (grid) grid.textContent = "Erreur de chargement des formations.";
      return;
    }

    const activeCourses = data.filter(course =>
      ["upcoming", "ongoing"].includes(course.status)
    );

    const completedCourses = data.filter(course =>
      course.status === "completed"
    );

    if (grid) {
      grid.innerHTML = activeCourses.length
        ? activeCourses.map(renderCourse).join("")
        : `<p class="academy-empty">${lang === "fr" ? "Aucune formation disponible pour le moment." : "No training available at the moment."}</p>`;
    }

    if (archives) {
      archives.innerHTML = completedCourses.length
        ? completedCourses.map(renderCourse).join("")
        : `<p class="academy-empty">${lang === "fr" ? "Aucune formation archivée pour le moment." : "No archived training yet."}</p>`;
    }
  }

  // ===== CHANGEMENT DE LANGUE =====
  const languageButton = document.getElementById("academyLanguage");

  if (languageButton) {
    languageButton.addEventListener("click", () => {
      lang = lang === "fr" ? "en" : "fr";

      document.documentElement.lang = lang;

      document.querySelectorAll("[data-fr][data-en]").forEach(element => {
        element.textContent = element.dataset[lang];
      });

      languageButton.textContent = lang === "fr" ? "EN" : "FR";

      loadAcademyCourses();
    });
  }

  loadAcademyCourses();

})();

