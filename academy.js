
(() => {
  // ===== CONNEXION SUPABASE =====
  const cfg = window.RACKRDC_CONFIG || window.KBEM_CONFIG || {};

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

  // Charger le logo commun à RACKRDC et RACKRDC Academy
  async function loadAcademyCompanyLogo() {
    if (!sb) return;
    document.querySelectorAll(".brand-logo").forEach(img => { img.src = "assets/rackrdc-logo.svg"; });
    const { data, error } = await sb.from("company_settings").select("logo_url").eq("id", 1).maybeSingle();
    if (!error && data?.logo_url) {
      document.querySelectorAll(".brand-logo").forEach(img => { img.src = data.logo_url; });
    }
  }
  loadAcademyCompanyLogo();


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



 // ===== AFFICHAGE DES CHAMPS SELON LE PAIEMENT =====

const paymentMethod = document.getElementById("registrationPaymentMethod");
const mobileFields = document.getElementById("registrationMobileMoneyFields");
const bankFields = document.getElementById("registrationBankFields");

const operator = document.getElementById("registrationOperator");
const mobileReference = document.getElementById("registrationReference");

const bank = document.getElementById("registrationBank");
const otherBank = document.getElementById("registrationOtherBank");
const bankReference = document.getElementById("registrationBankReference");

function updatePaymentFields() {
  // Le script peut être chargé sur une page où le formulaire d'inscription
  // n'est pas présent : ne jamais accéder aux champs absents.
  if (!paymentMethod) return;

  const isMobile = paymentMethod.value === "mobile_money";
  const isBank = paymentMethod.value === "bank_transfer";
  const isOtherBank = isBank && bank?.value === "Autre";

  if (mobileFields) mobileFields.hidden = !isMobile;
  if (bankFields) bankFields.hidden = !isBank;

  if (operator) operator.required = isMobile;
  if (mobileReference) mobileReference.required = isMobile;

  if (bank) bank.required = isBank;
  if (bankReference) bankReference.required = isBank;

  if (otherBank) {
    otherBank.hidden = !isOtherBank;
    otherBank.required = isOtherBank;
  }
}

paymentMethod?.addEventListener("change", updatePaymentFields);
bank?.addEventListener("change", updatePaymentFields);
otherBank?.addEventListener("input", function () {
  this.required = paymentMethod?.value === "bank_transfer"
    && bank?.value === "Autre";
});

updatePaymentFields();



 // ===== OUVRIR LE POPUP D'INSCRIPTION =====

document.addEventListener("click", async function(event) {
  const button = event.target.closest(".academy-register-btn[data-course-id]");
  if (!button) return;

  const section = document.getElementById("academyRegistrationSection");
  const courseInput = document.getElementById("registrationCourseId");
  const title = document.getElementById("academyRegistrationTitle");

  if (!section || !courseInput || !title) return;

  courseInput.value = button.dataset.courseId;
  title.textContent = "Chargement de la formation...";

  section.hidden = false;
  document.body.style.overflow = "hidden";

  const { data: course, error } = await sb
    .from("academy_courses")
    .select("title_fr, title_en")
    .eq("id", button.dataset.courseId)
    .single();

  title.textContent = !error && course
    ? "Inscription — " + (course.title_fr || course.title_en)
    : "Inscription à une formation";
});

  
 // ===== FERMETURE DU POPUP D'INSCRIPTION =====

const registrationSection = document.getElementById("academyRegistrationSection");
const closeRegistrationButton = document.getElementById("closeAcademyRegistration");

function closeRegistrationPopup() {
  registrationSection.hidden = true;
  document.body.style.overflow = "";
}

closeRegistrationButton?.addEventListener("click", closeRegistrationPopup);

// Fermer en cliquant sur le fond sombre
registrationSection?.addEventListener("click", function(event) {
  if (event.target === registrationSection) {
    closeRegistrationPopup();
  }
});

// Fermer avec la touche Échap
document.addEventListener("keydown", function(event) {
  if (event.key === "Escape" && !registrationSection.hidden) {
    closeRegistrationPopup();
  }
});


// ENREGISTRER UNE INSCRIPTION RACKRDC ACADEMY
document.getElementById("academyRegistrationForm")
  ?.addEventListener("submit", async function (event) {
    event.preventDefault();

    const status = document.getElementById("academyRegistrationStatus");
    status.textContent = "Enregistrement en cours...";

    const courseId = document.getElementById("registrationCourseId").value;
    const paymentMethod = document.getElementById("registrationPaymentMethod").value;

    // Vérifier la formation
    const { data: course, error: courseError } = await sb
      .from("academy_courses")
      .select("id, price, status, is_published")
      .eq("id", courseId)
      .single();

    if (courseError || !course || !course.is_published || course.status !== "upcoming") {
      status.textContent = "Cette formation n'est pas disponible pour l'inscription.";
      return;
    }

   
const payload = {
  course_id: Number(courseId),
  full_name: document.getElementById("registrationName").value.trim(),
  email: document.getElementById("registrationEmail").value.trim() || null,
  phone: document.getElementById("registrationPhone").value.trim(),
  address: document.getElementById("registrationAddress").value.trim() || null,
  organization: document.getElementById("registrationOrganization").value.trim() || null,

  payment_method: paymentMethod,

  mobile_money_operator: paymentMethod === "mobile_money"
    ? document.getElementById("registrationOperator").value
    : null,

  transaction_reference: paymentMethod === "mobile_money"
    ? document.getElementById("registrationReference").value.trim()
    : paymentMethod === "bank_transfer"
      ? document.getElementById("registrationBankReference").value.trim()
      : null,
  mobile_money_date: paymentMethod === "mobile_money"
    ? document.getElementById("registrationMobileMoneyDate").value || null
    : null,

  bank_name: paymentMethod === "bank_transfer"
    ? (
        document.getElementById("registrationBank").value === "Autre"
          ? document.getElementById("registrationOtherBank").value.trim()
          : document.getElementById("registrationBank").value
      )
    : null,

  bank_account_holder: paymentMethod === "bank_transfer"
    ? document.getElementById("registrationBankHolder").value.trim() || null
    : null,

  bank_transfer_date: paymentMethod === "bank_transfer"
    ? document.getElementById("registrationBankDate").value || null
    : null,

  amount_due: Number(course.price || 0),
  amount_paid: 0,
  payment_status: "pending",
  registration_status: "pending"
};

    const { error } = await sb
      .from("academy_registrations")
      .insert(payload);

    if (error) {
      console.error("Erreur inscription :", error);
      status.textContent = "Erreur : " + error.message;
      return;
    }

    // Afficher la confirmation
status.textContent = "Votre inscription a été envoyée avec succès !";

status.style.color = "#16803c";
status.style.fontWeight = "bold";

// Réinitialiser le formulaire et les champs de paiement
document.getElementById("academyRegistrationForm").reset();

updatePaymentFields();

// Laisser le client lire le message pendant 4 secondes
setTimeout(function () {
  closeRegistrationPopup();

  status.textContent = "";
  status.style.color = "";
  status.style.fontWeight = "";
}, 4000);
  });

  
})();

