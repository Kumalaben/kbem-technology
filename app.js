(() => {
 const cfg=window.KBEM_CONFIG||{}, ready=typeof cfg.SUPABASE_URL==="string"&&cfg.SUPABASE_URL.startsWith("https://")&&typeof cfg.SUPABASE_ANON_KEY==="string"&&(cfg.SUPABASE_ANON_KEY.startsWith("ey")||cfg.SUPABASE_ANON_KEY.startsWith("sb_publishable_"));
 const sb=ready?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
 let lang="fr";
 document.getElementById("year").textContent=new Date().getFullYear();
 document.getElementById("langBtn").addEventListener("click",()=>{lang=lang==="fr"?"en":"fr";document.documentElement.lang=lang;document.getElementById("langBtn").textContent=lang==="fr"?"EN":"FR";document.querySelectorAll("[data-fr]").forEach(el=>el.textContent=el.dataset[lang]);});
 document.getElementById("menuBtn").addEventListener("click",()=>document.getElementById("nav").classList.toggle("open"));
 async function submitForm(formId,table,statusId){const form=document.getElementById(formId);form.addEventListener("submit",async e=>{e.preventDefault();const status=document.getElementById(statusId);if(!sb){status.textContent="Configuration Supabase requise avant l'envoi.";return;}const data=Object.fromEntries(new FormData(form).entries());try{const {error}=await sb.from(table).insert(data);if(error)throw error;status.textContent=lang==="fr"?"Votre demande a été envoyée. Merci !":"Your request has been sent. Thank you!";form.reset();}catch(err){status.textContent="Erreur : "+err.message;}});}
 submitForm("contactForm","contact_messages","contactStatus");submitForm("quoteForm","quote_requests","quoteStatus");
})();
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}
}

  const grid = document.getElementById("servicesGrid");
  if (!grid) return;

  const lang = document.documentElement.lang === "en" ? "en" : "fr";

  grid.innerHTML = data.map(service => `
    <article class="card">
      <h3>${escapeHtml(service[`title_${lang}`] || service.title_fr || "")}</h3>
      <p>${escapeHtml(service[`description_${lang}`] || service.description_fr || "")}</p>
    </article>
  `).join("");
}

document.addEventListener("DOMContentLoaded", loadPublicServices);
