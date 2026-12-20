
(() => {
const c=window.RACKRDC_CONFIG||{}, ready=typeof c.SUPABASE_URL==="string"&&c.SUPABASE_URL.startsWith("https://")&&typeof c.SUPABASE_ANON_KEY==="string"&&(c.SUPABASE_ANON_KEY.startsWith("ey")||c.SUPABASE_ANON_KEY.startsWith("sb_publishable_"));
 const sb=ready?window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY):null;
 const $=id=>document.getElementById(id), status=(id,msg)=>$(id).textContent=msg;
 if(!sb){status("loginStatus","Ajoutez d'abord l'URL et la clé publique Supabase dans config.js.");}
 $("loginForm").addEventListener("submit",async e=>{e.preventDefault();if(!sb)return;const d=Object.fromEntries(new FormData(e.target));const {data,error}=await sb.auth.signInWithPassword({email:d.email,password:d.password});if(error){status("loginStatus",error.message);return;}await showDashboard(data.user);});
 async function showDashboard(user){const {data:profile,error}=await sb.from("profiles").select("full_name,role").eq("id",user.id).single();if(error||!profile||profile.role!=="admin"){await sb.auth.signOut();status("loginStatus","Ce compte ne possède pas le rôle administrateur.");return;} $("loginPanel").hidden=true;$("dashboard").hidden=false;$("welcome").textContent="Connecté : "+(profile.full_name||user.email);await refresh();}
 $("logoutBtn").addEventListener("click",async()=>{await sb.auth.signOut();location.reload();});


 // ===== GESTION DU LOGO DE L'ENTREPRISE =====
 const DEFAULT_COMPANY_LOGO = "assets/rackrdc-logo.svg";
 function applyAdminCompanyLogo(url) {
   const logo = url || DEFAULT_COMPANY_LOGO;
   const preview = $("companyLogoPreview");
   if (preview) preview.src = logo;
   document.querySelectorAll(".brand-logo").forEach(img => { img.src = logo; });
 }
 $("uploadCompanyLogoBtn")?.addEventListener("click", async () => {
   const fileInput = $("companyLogoFile");
   const file = fileInput?.files?.[0];
   if (!file) { status("companyLogoStatus", "Choisissez d'abord une image."); return; }
   const allowed = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
   if (!allowed.includes(file.type)) { status("companyLogoStatus", "Format non accepté. Utilisez PNG, JPG, WEBP ou SVG."); return; }
   if (file.size > 2 * 1024 * 1024) { status("companyLogoStatus", "Le fichier dépasse la limite de 2 Mo."); return; }
   const button = $("uploadCompanyLogoBtn");
   button.disabled = true;
   status("companyLogoStatus", "Téléversement du logo...");
   try {
     const path = "branding/logo";
     const { error: uploadError } = await sb.storage.from("company-branding").upload(path, file, {
       upsert: true, contentType: file.type, cacheControl: "0"
     });
     if (uploadError) throw uploadError;
     const { data: publicData } = sb.storage.from("company-branding").getPublicUrl(path);
     const logoUrl = publicData.publicUrl + "?v=" + Date.now();
     const { error: saveError } = await sb.from("company_settings").update({ logo_url: logoUrl }).eq("id", 1);
     if (saveError) throw saveError;
     applyAdminCompanyLogo(logoUrl);
     status("companyLogoStatus", "Logo mis à jour avec succès sur RACKRDC et RACKRDC Academy.");
     fileInput.value = "";
   } catch (error) {
     status("companyLogoStatus", "Erreur : " + (error.message || "impossible d'enregistrer le logo."));
   } finally {
     button.disabled = false;
   }
 });

 // ===== PHOTO DE PRESENTATION DE L'EQUIPE =====
 $("uploadTeamCoverBtn")?.addEventListener("click", async () => {
   const input = $("teamCoverFile");
   const file = input?.files?.[0];
   if (!file) { status("teamCoverStatus", "Choisissez d'abord une photo."); return; }
   const allowed = ["image/jpeg", "image/png", "image/webp"];
   if (!allowed.includes(file.type)) { status("teamCoverStatus", "Format non accepté. Utilisez JPG, PNG ou WEBP."); return; }
   if (file.size > 5 * 1024 * 1024) { status("teamCoverStatus", "La photo dépasse la limite de 5 Mo."); return; }
   const button = $("uploadTeamCoverBtn");
   button.disabled = true;
   status("teamCoverStatus", "Téléversement de la photo...");
   try {
     const safeName = file.name.replace(/[^\w.-]/g, "_");
     const path = "team-page/" + Date.now() + "-" + safeName;
     const { error: uploadError } = await sb.storage.from("Team_pictures").upload(path, file, {
       contentType: file.type, cacheControl: "3600", upsert: false
     });
     if (uploadError) throw uploadError;
     const { data: publicData } = sb.storage.from("Team_pictures").getPublicUrl(path);
     const imageUrl = publicData.publicUrl;
     const { error: saveError } = await sb.from("company_settings").update({ team_cover_url: imageUrl }).eq("id", 1);
     if (saveError) throw saveError;
     $("teamCoverPreview").src = imageUrl;
     $("teamCoverPreview").hidden = false;
     input.value = "";
     status("teamCoverStatus", "Photo de présentation enregistrée. Elle sera visible sur l'accueil et la page Notre équipe.");
   } catch (error) {
     status("teamCoverStatus", "Erreur : " + (error.message || "impossible d'enregistrer la photo."));
   } finally {
     button.disabled = false;
   }
 });
 // ===== COORDONNEES DE L'ENTREPRISE =====
 async function loadCompanySettings() {
   const form = $("companySettingsForm");
   if (!form || !sb) return;
   const { data, error } = await sb.from("company_settings")
     .select("address,email,phone,secondary_phone,whatsapp,opening_hours,logo_url,team_cover_url")
     .eq("id", 1).maybeSingle();
   if (error) { status("companySettingsStatus", "Erreur de chargement : " + error.message); return; }
   if (!data) { status("companySettingsStatus", "Aucune coordonnée trouvée pour l'identifiant 1."); return; }
   applyAdminCompanyLogo(data.logo_url);
   const teamCoverPreview = $("teamCoverPreview");
   if (teamCoverPreview) { teamCoverPreview.src = data.team_cover_url || ""; teamCoverPreview.hidden = !data.team_cover_url; }
   form.elements.address.value = data.address || "";
   form.elements.email.value = data.email || "";
   form.elements.phone.value = data.phone || "";
   form.elements.secondary_phone.value = data.secondary_phone || "";
   form.elements.whatsapp.value = data.whatsapp || "";
   form.elements.opening_hours.value = data.opening_hours || "";
   status("companySettingsStatus", "Coordonnées chargées.");
 }
 $("companySettingsForm")?.addEventListener("submit", async event => {
   event.preventDefault();
   if (!sb) return;
   const form = event.currentTarget;
   const payload = Object.fromEntries(new FormData(form).entries());
   const button = form.querySelector('button[type="submit"]');
   button.disabled = true;
   status("companySettingsStatus", "Enregistrement...");
   const { error } = await sb.from("company_settings").update(payload).eq("id", 1);
   button.disabled = false;
   if (error) { status("companySettingsStatus", "Erreur d'enregistrement : " + error.message); return; }
   status("companySettingsStatus", "Coordonnées enregistrées avec succès.");
 });
 // ===== GESTION DES RESEAUX SOCIAUX =====
 const SOCIAL_PLATFORMS = {
   whatsapp_channel: { label: "Chaîne WhatsApp", short: "WA" },
   facebook: { label: "Facebook", short: "f" },
   instagram: { label: "Instagram", short: "◎" },
   linkedin: { label: "LinkedIn", short: "in" },
   x: { label: "X (Twitter)", short: "X" },
   youtube: { label: "YouTube", short: "▶" },
   gmail: { label: "Gmail / E-mail", short: "✉" }
 };
 let adminSocialLinks = [];
 let adminWhatsappMessages = [];
 async function persistSocialLinksConfig(patch) {
   const { data, error: readError } = await sb.from("company_settings").select("social_links").eq("id", 1).maybeSingle();
   if (readError) return { error: readError };
   let config = data?.social_links || {};
   if (typeof config === "string") { try { config = JSON.parse(config); } catch { config = {}; } }
   if (!config || typeof config !== "object" || Array.isArray(config)) config = { items: Array.isArray(config) ? config : [] };
   const { error } = await sb.from("company_settings").update({ social_links: { ...config, ...patch } }).eq("id", 1);
   return { error };
 }

 function socialItemName(item) {
   return String(item.name || SOCIAL_PLATFORMS[item.platform]?.label || item.platform || "Réseau social");
 }
 function socialItemLogo(item) {
   if (item.logo_url) return item.logo_url;
   try {
     const domain = item.platform === "gmail" ? "gmail.com" : new URL(item.url).hostname;
     return "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(domain) + "&sz=128";
   } catch { return ""; }
 }
 function renderSocialLinksAdmin() {
   const list = $("socialLinksAdminList");
   if (!list) return;
   if (!adminSocialLinks.length) { list.innerHTML = '<p>Aucun réseau social enregistré pour le moment.</p>'; return; }
   list.innerHTML = adminSocialLinks.slice().sort((a,b) => (a.display_order || 0) - (b.display_order || 0)).map(item => {
     const name = socialItemName(item);
     const href = item.platform === "gmail" ? "mailto:" + String(item.url).replace(/^mailto:/i, "") : item.url;
     const target = item.platform === "gmail" ? "" : ' target="_blank" rel="noopener noreferrer"';
     const logo = socialItemLogo(item);
     return '<article class="social-admin-item"><div class="social-admin-info"><span class="social-admin-icon">' + (logo ? '<img src="' + escapeHtml(logo) + '" alt="" loading="lazy">' : '↗') + '</span><div><strong>' + escapeHtml(name) + '</strong><a href="' + escapeHtml(href) + '"' + target + '>' + escapeHtml(item.url) + '</a><small>' + (item.is_published ? 'Publié sur le site' : 'Dépublié — masqué du site') + '</small></div></div><div class="social-admin-actions"><button type="button" class="outline social-action-edit" onclick="editSocialLink(\'' + escapeHtml(item.id) + '\')">Modifier</button><button type="button" class="outline" onclick="toggleSocialLinkPublication(\'' + escapeHtml(item.id) + '\',' + (!item.is_published) + ')">' + (item.is_published ? 'Dépublier' : 'Publier') + '</button><button type="button" class="outline social-action-delete" onclick="deleteSocialLink(\'' + escapeHtml(item.id) + '\')">Supprimer</button></div></article>';
   }).join("");
 }
 async function loadSocialLinksAdmin() {
   const { data, error } = await sb.from("company_settings").select("social_links").eq("id", 1).maybeSingle();
   if (error) { status("socialLinkStatus", "Erreur de chargement : " + error.message); return; }
   let links = data?.social_links || {};
   if (typeof links === "string") { try { links = JSON.parse(links); } catch { links = []; } }
   adminSocialLinks = Array.isArray(links) ? links : (Array.isArray(links?.items) ? links.items : []);
   renderSocialLinksAdmin();
 }
 function resetSocialLinkForm() {
   $("socialLinkForm")?.reset(); $("socialLinkId").value = ""; $("socialOrder").value = 0;
   $("socialPublished").checked = true; $("socialSubmitBtn").textContent = "Ajouter le lien"; $("socialCancelBtn").hidden = true;
 }
 $("socialLinkForm")?.addEventListener("submit", async event => {
   event.preventDefault(); if (!sb) return;
   const id = $("socialLinkId").value || (window.crypto?.randomUUID ? crypto.randomUUID() : "social-" + Date.now());
   const entry = {
     id,
     name: $("socialName").value.trim(),
     url: $("socialUrl").value.trim(),
     logo_url: $("socialLogoUrl").value.trim(),
     display_order: Number($("socialOrder").value) || 0,
     is_published: $("socialPublished").checked
   };
   if (!entry.name) { status("socialLinkStatus", "Saisissez le nom du réseau social."); return; }
   try {
     const parsedUrl = new URL(entry.url);
     if (parsedUrl.protocol !== "https:") throw new Error("invalid");
   } catch { status("socialLinkStatus", "Le lien du réseau doit être une URL valide commençant par https://"); return; }
   if (entry.logo_url) {
     try {
       const logoUrl = new URL(entry.logo_url);
       if (!["https:", "http:"].includes(logoUrl.protocol)) throw new Error("invalid");
     } catch { status("socialLinkStatus", "L’URL du logo n’est pas valide."); return; }
   }
   const exists = adminSocialLinks.some(item => item.id === id);
   const next = exists ? adminSocialLinks.map(item => item.id === id ? entry : item) : [...adminSocialLinks, entry];
   const button = $("socialSubmitBtn"); button.disabled = true; status("socialLinkStatus", "Enregistrement...");
   const { error } = await persistSocialLinksConfig({ items: next });
   button.disabled = false;
   if (error) { status("socialLinkStatus", "Erreur : " + error.message); return; }
   adminSocialLinks = next; renderSocialLinksAdmin(); resetSocialLinkForm();
   status("socialLinkStatus", exists ? "Lien modifié avec succès." : "Lien ajouté avec succès.");
 });
 $("socialCancelBtn")?.addEventListener("click", resetSocialLinkForm);
 window.editSocialLink = function(id) {
   const item = adminSocialLinks.find(link => link.id === id); if (!item) return;
   $("socialLinkId").value = item.id;
   $("socialName").value = socialItemName(item);
   $("socialUrl").value = item.url || "";
   $("socialLogoUrl").value = item.logo_url || "";
   $("socialOrder").value = item.display_order ?? 0; $("socialPublished").checked = !!item.is_published;
   $("socialSubmitBtn").textContent = "Enregistrer les modifications"; $("socialCancelBtn").hidden = false;
   $("socialLinkForm").scrollIntoView({ behavior: "smooth", block: "center" });
 };
 window.toggleSocialLinkPublication = async function(id, publish) {
   const next = adminSocialLinks.map(item => item.id === id ? { ...item, is_published: publish } : item);
   const { error } = await persistSocialLinksConfig({ items: next });
   if (error) { alert("Impossible de modifier la publication : " + error.message); return; }
   adminSocialLinks = next; renderSocialLinksAdmin();
 };
 window.deleteSocialLink = async function(id) {
   if (!confirm("Supprimer définitivement ce lien de réseau social ?")) return;
   const next = adminSocialLinks.filter(item => item.id !== id);
   const { error } = await persistSocialLinksConfig({ items: next });
   if (error) { alert("Impossible de supprimer ce lien : " + error.message); return; }
   adminSocialLinks = next; renderSocialLinksAdmin(); status("socialLinkStatus", "Lien supprimé.");
 };


 


 // ===== GESTION DES MESSAGES AUTOMATIQUES WHATSAPP =====
 async function loadWhatsappMessagesAdmin() {
   const { data, error } = await sb.from("company_settings").select("social_links").eq("id", 1).maybeSingle();
   if (error) { status("whatsappMessageStatus", "Erreur de chargement : " + error.message); return; }
   let config = data?.social_links || {};
   if (typeof config === "string") { try { config = JSON.parse(config); } catch { config = {}; } }
   adminWhatsappMessages = Array.isArray(config?.whatsapp_messages) ? config.whatsapp_messages : [];
   if (!adminWhatsappMessages.length) {
     adminWhatsappMessages = [{
       id: "whatsapp-default",
       title: "Demande générale",
       message: "Bonjour RACKRDC, je souhaite obtenir des informations sur vos services.",
       is_active: true
     }];
     const { error: seedError } = await persistSocialLinksConfig({ whatsapp_messages: adminWhatsappMessages });
     if (seedError) console.warn("Le message WhatsApp par défaut n'a pas pu être initialisé :", seedError);
   }
   renderWhatsappMessagesAdmin();
 }
 function renderWhatsappMessagesAdmin() {
   const list = $("whatsappMessagesAdminList");
   if (!list) return;
   if (!adminWhatsappMessages.length) { list.innerHTML = "<p>Aucun message enregistré. Ajoutez un premier message ci-dessus.</p>"; return; }
   list.innerHTML = adminWhatsappMessages.map(item => '<article class="social-admin-item"><div class="social-admin-info"><div><strong>' + escapeHtml(item.title || "Message WhatsApp") + '</strong><p>' + escapeHtml(item.message || "") + '</p><small>' + (item.is_active ? "Message actif sur le bouton WhatsApp" : "Inactif") + '</small></div></div><div class="social-admin-actions"><button type="button" class="outline social-action-edit" onclick="editWhatsappMessage(\'' + escapeHtml(item.id) + '\')">Modifier</button>' + (!item.is_active ? '<button type="button" class="outline" onclick="activateWhatsappMessage(\'' + escapeHtml(item.id) + '\')">Activer</button>' : '<button type="button" class="outline" disabled>Actif</button>') + '<button type="button" class="outline social-action-delete" onclick="deleteWhatsappMessage(\'' + escapeHtml(item.id) + '\')">Supprimer</button></div></article>').join("");
 }
 function resetWhatsappMessageForm() {
   $("whatsappMessageForm")?.reset();
   $("whatsappMessageId").value = "";
   $("whatsappMessageSubmitBtn").textContent = "Ajouter le message";
   $("whatsappMessageCancelBtn").hidden = true;
 }
 async function saveWhatsappMessages(next, successText) {
   const { error } = await persistSocialLinksConfig({ whatsapp_messages: next });
   if (error) { status("whatsappMessageStatus", "Erreur : " + error.message); return false; }
   adminWhatsappMessages = next;
   renderWhatsappMessagesAdmin();
   status("whatsappMessageStatus", successText);
   return true;
 }
 $("whatsappMessageForm")?.addEventListener("submit", async event => {
   event.preventDefault();
   if (!sb) return;
   const id = $("whatsappMessageId").value || (window.crypto?.randomUUID ? crypto.randomUUID() : "wa-message-" + Date.now());
   const title = $("whatsappMessageTitle").value.trim();
   const message = $("whatsappMessageText").value.trim();
   if (!title || !message) { status("whatsappMessageStatus", "Renseignez le nom et le texte du message."); return; }
   const exists = adminWhatsappMessages.some(item => item.id === id);
   const entry = { id, title, message, is_active: exists ? !!adminWhatsappMessages.find(item => item.id === id)?.is_active : adminWhatsappMessages.length === 0 };
   const next = exists ? adminWhatsappMessages.map(item => item.id === id ? entry : item) : [...adminWhatsappMessages, entry];
   const button = $("whatsappMessageSubmitBtn");
   button.disabled = true;
   status("whatsappMessageStatus", "Enregistrement...");
   const saved = await saveWhatsappMessages(next, exists ? "Message modifié avec succès." : "Message ajouté avec succès.");
   button.disabled = false;
   if (saved) resetWhatsappMessageForm();
 });
 $("whatsappMessageCancelBtn")?.addEventListener("click", resetWhatsappMessageForm);
 window.editWhatsappMessage = function(id) {
   const item = adminWhatsappMessages.find(message => message.id === id);
   if (!item) return;
   $("whatsappMessageId").value = item.id;
   $("whatsappMessageTitle").value = item.title || "";
   $("whatsappMessageText").value = item.message || "";
   $("whatsappMessageSubmitBtn").textContent = "Enregistrer les modifications";
   $("whatsappMessageCancelBtn").hidden = false;
   $("whatsappMessageForm").scrollIntoView({ behavior: "smooth", block: "center" });
 };
 window.activateWhatsappMessage = async function(id) {
   const next = adminWhatsappMessages.map(item => ({ ...item, is_active: item.id === id }));
   await saveWhatsappMessages(next, "Le message sélectionné est maintenant actif.");
 };
 window.deleteWhatsappMessage = async function(id) {
   if (!confirm("Supprimer définitivement ce message WhatsApp ?")) return;
   let next = adminWhatsappMessages.filter(item => item.id !== id);
   if (!next.some(item => item.is_active) && next.length) next = next.map((item, index) => ({ ...item, is_active: index === 0 }));
   if (await saveWhatsappMessages(next, "Message supprimé.")) resetWhatsappMessageForm();
 };

 // ===== CATEGORIES DES REALISATIONS =====
 let projectCategories = [];

 async function loadProjectCategories() {
   const { data, error } = await sb.from("project_categories")
     .select("id,parent_id,name_fr,name_en,slug,display_order,is_active")
     .order("display_order", { ascending: true });
   if (error) {
     status("projectCategoryStatus", "Erreur de chargement des catégories : " + error.message);
     return;
   }
   projectCategories = data || [];
   const roots = projectCategories.filter(item => !item.parent_id);
   const children = projectCategories.filter(item => item.parent_id);

   const parentSelect = $("projectCategoryParent");
   if (parentSelect) parentSelect.innerHTML = '<option value="">Catégorie principale</option>' +
     roots.map(item => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.name_fr) + '</option>').join("");

   const projectOptions = '<option value="">Sélectionnez une sous-catégorie</option>' +
     roots.map(root => {
       const options = children.filter(child => child.parent_id === root.id)
         .map(child => '<option value="' + escapeHtml(child.id) + '">' + escapeHtml(child.name_fr) + ' / ' + escapeHtml(root.name_fr) + '</option>').join("");
       return options ? '<optgroup label="' + escapeHtml(root.name_fr) + '">' + options + '</optgroup>' : "";
     }).join("");
   if ($("projectCategorySelect")) $("projectCategorySelect").innerHTML = projectOptions;
   if ($("editProjectCategory")) $("editProjectCategory").innerHTML = projectOptions;

   const { data: publishedProjects, error: statsError } = await sb.from("projects").select("category_id").eq("is_published", true);
   const statsBox = $("adminProjectStats");
   if (statsBox) {
     if (statsError) {
       statsBox.textContent = "Impossible de calculer les statistiques : " + statsError.message;
     } else {
       const projectRows = publishedProjects || [];
       const statCards = roots.map(root => {
         const subIds = children.filter(child => child.parent_id === root.id).map(child => child.id);
         const total = projectRows.filter(project => subIds.includes(project.category_id)).length;
         return '<article class="admin-tile"><b>' + total + '</b><span>' + escapeHtml(root.name_fr) + '</span></article>';
       }).join("");
       statsBox.innerHTML = '<div class="admin-grid">' + statCards + '<article class="admin-tile"><b>' + projectRows.length + '</b><span>Total des réalisations publiées</span></article></div>';
     }
   }

   const list = $("projectCategoriesList");
   if (list) {
     list.innerHTML = roots.map(root => {
       const subs = children.filter(child => child.parent_id === root.id);
       const rootState = root.is_active
         ? '<button type="button" class="outline" data-category-toggle="' + escapeHtml(root.id) + '">Dépublier</button>'
         : '<button type="button" class="btn" data-category-toggle="' + escapeHtml(root.id) + '">Publier</button>';
       return '<div class="list-row"><h3>' + escapeHtml(root.name_fr) + ' <small>/ ' + escapeHtml(root.name_en) + '</small> ' +
         (root.is_active ? '<small>— Publiée</small>' : '<small>— Dépubliée</small>') +
         '<div class="category-admin-actions"><button type="button" class="btn" data-category-edit-root="' + escapeHtml(root.id) + '">Modifier</button>' + rootState + '<button type="button" class="delete-btn" data-category-delete-root="' + escapeHtml(root.id) + '">Supprimer</button></div></h3>' +
         (subs.length ? subs.map(sub => {
           const state = sub.is_active
             ? '<button type="button" class="outline" data-category-toggle="' + escapeHtml(sub.id) + '">Dépublier</button>'
             : '<button type="button" class="btn" data-category-toggle="' + escapeHtml(sub.id) + '">Publier</button>';
           return '<div class="category-admin-row"><span>' + escapeHtml(sub.name_fr) + ' <small>/ ' + escapeHtml(sub.name_en) + '</small> ' + (sub.is_active ? '<small>— Publiée</small>' : '<small>— Dépubliée</small>') + '</span><div class="category-admin-actions"><button type="button" class="btn" data-category-edit="' + escapeHtml(sub.id) + '">Modifier</button>' + state + '<button type="button" class="delete-btn" data-category-delete="' + escapeHtml(sub.id) + '">Supprimer</button></div></div>';
         }).join("") : '<p class="muted">Aucune section enregistrée dans cette catégorie.</p>') +
         '</div>';
     }).join("") || "Aucune catégorie enregistrée.";

     list.querySelectorAll("[data-category-edit-root]").forEach(button => {
       button.addEventListener("click", () => {
         const category = projectCategories.find(item => item.id === button.dataset.categoryEditRoot);
         if (!category) return;
         $("projectCategoryId").value = category.id;
         $("projectCategorySubmitBtn").textContent = "Enregistrer les modifications";
         $("projectCategoryParent").value = "";
         $("projectCategoryParent").disabled = true;
         $("projectCategoryNameFr").value = category.name_fr || "";
         $("projectCategoryNameEn").value = category.name_en || "";
         $("projectCategorySlug").value = category.slug || "";
         $("projectCategoryOrder").value = category.display_order || 0;
         status("projectCategoryStatus", "Modification de la catégorie principale : " + category.name_fr);
         $("projectCategoryForm").scrollIntoView({ behavior: "smooth", block: "center" });
       });
     });
     list.querySelectorAll("[data-category-edit]").forEach(button => {
       button.addEventListener("click", () => {
         const category = projectCategories.find(item => item.id === button.dataset.categoryEdit);
         if (!category) return;
         $("projectCategoryId").value = category.id;
         $("projectCategorySubmitBtn").textContent = "Enregistrer les modifications";
         $("projectCategoryParent").disabled = false;
         $("projectCategoryParent").value = category.parent_id || "";
         $("projectCategoryNameFr").value = category.name_fr || "";
         $("projectCategoryNameEn").value = category.name_en || "";
         $("projectCategorySlug").value = category.slug || "";
         $("projectCategoryOrder").value = category.display_order || 0;
         status("projectCategoryStatus", "Modification de la section : " + category.name_fr);
         $("projectCategoryForm").scrollIntoView({ behavior: "smooth", block: "center" });
       });
     });
     list.querySelectorAll("[data-category-toggle]").forEach(button => {
       button.addEventListener("click", async () => {
         const category = projectCategories.find(item => item.id === button.dataset.categoryToggle);
         if (!category) return;
         const nextState = !category.is_active;
         if (!confirm("Voulez-vous " + (nextState ? "publier" : "dépublier") + " « " + category.name_fr + " » ?")) return;
         const { error } = await sb.from("project_categories").update({ is_active: nextState }).eq("id", category.id);
         if (error) { alert("Erreur : " + error.message); return; }
         status("projectCategoryStatus", nextState ? "Élément publié avec succès." : "Élément dépublié avec succès.");
         await loadProjectCategories();
       });
     });
     list.querySelectorAll("[data-category-delete]").forEach(button => {
       button.addEventListener("click", async () => {
         const category = projectCategories.find(item => item.id === button.dataset.categoryDelete);
         if (!category || !confirm("Supprimer définitivement la section « " + category.name_fr + " » ?")) return;
         const { count, error: countError } = await sb.from("projects").select("id", { count: "exact", head: true }).eq("category_id", category.id);
         if (countError) { alert(countError.message); return; }
         if (count > 0) { alert("Cette section contient des réalisations. Reclassez-les avant de la supprimer."); return; }
         const { error } = await sb.from("project_categories").delete().eq("id", category.id);
         if (error) { alert("Erreur : " + error.message); return; }
         await loadProjectCategories();
       });
     });
     list.querySelectorAll("[data-category-delete-root]").forEach(button => {
       button.addEventListener("click", async () => {
         const category = projectCategories.find(item => item.id === button.dataset.categoryDeleteRoot);
         if (!category) return;
         const childIds = projectCategories.filter(item => item.parent_id === category.id).map(item => item.id);
         if (childIds.length) { alert("Supprimez d'abord ou déplacez les sections de cette catégorie."); return; }
         if (!confirm("Supprimer définitivement la catégorie « " + category.name_fr + " » ?")) return;
         const { count, error: countError } = await sb.from("projects").select("id", { count: "exact", head: true }).eq("category_id", category.id);
         if (countError) { alert(countError.message); return; }
         if (count > 0) { alert("Cette catégorie est utilisée par des réalisations. Reclassez-les avant de la supprimer."); return; }
         const { error } = await sb.from("project_categories").delete().eq("id", category.id);
         if (error) { alert("Erreur : " + error.message); return; }
         await loadProjectCategories();
       });
     });
   }
 }

 $("projectCategoryForm")?.addEventListener("submit", async event => {
   event.preventDefault();
   const nameFr = $("projectCategoryNameFr").value.trim();
   const nameEn = $("projectCategoryNameEn").value.trim();
   const editingCategory = projectCategories.find(item => item.id === $("projectCategoryId").value);
   const parentId = editingCategory && !editingCategory.parent_id ? null : ($("projectCategoryParent").value || null);
   const slugInput = $("projectCategorySlug").value.trim();
   const slug = (slugInput || nameFr.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")) + (parentId ? "" : "");
   const categoryId = $("projectCategoryId").value;
   const payload = { name_fr: nameFr, name_en: nameEn, parent_id: parentId, slug, display_order: Number($("projectCategoryOrder").value || 0), is_active: true };
   status("projectCategoryStatus", "Enregistrement...");
   const result = categoryId
     ? await sb.from("project_categories").update(payload).eq("id", categoryId)
     : await sb.from("project_categories").insert(payload);
   if (result.error) { status("projectCategoryStatus", "Erreur : " + result.error.message); return; }
   status("projectCategoryStatus", categoryId ? "Élément modifié avec succès." : (parentId ? "Section ajoutée avec succès." : "Catégorie principale ajoutée avec succès."));
   await loadProjectCategories();

   // Réinitialiser explicitement tous les champs après une création réussie.
   const categoryForm = $("projectCategoryForm");
   categoryForm.reset();
   $("projectCategoryId").value = "";
   $("projectCategoryParent").value = "";
   $("projectCategoryParent").disabled = false;
   $("projectCategoryNameFr").value = "";
   $("projectCategoryNameEn").value = "";
   $("projectCategorySlug").value = "";
   $("projectCategoryOrder").value = "0";
   $("projectCategorySubmitBtn").textContent = "Ajouter la catégorie";
 });

 // CHARGER LES PROJETS

 let projectsCurrentPage = 1;
const PROJECTS_PER_PAGE = 1;
 

// ===== CHARGER LES PROJETS =====

async function loadProjects() {
  const list = $("projectsList");
  if (!list) return;

  list.textContent = "Chargement des projets...";

  const { data, error } = await sb
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    list.textContent = error.message;
    return;
  }

  const term = ($("projectsSearch")?.value || "").trim().toLowerCase();

  const filteredData = (data || []).filter(project => {
    const searchable = [
      project.title_fr,
      project.title_en
    ].join(" ").toLowerCase();

    return searchable.includes(term);
  });

  const total = filteredData.length;

  if (total === 0) {
    list.innerHTML = term
      ? "Aucun projet ne correspond à votre recherche."
      : "Aucun projet enregistré.";
    return;
  }

  const totalPages = Math.ceil(total / PROJECTS_PER_PAGE);

  projectsCurrentPage = Math.min(
    Math.max(1, projectsCurrentPage),
    totalPages
  );

  const start = (projectsCurrentPage - 1) * PROJECTS_PER_PAGE;
  const pageData = filteredData.slice(start, start + PROJECTS_PER_PAGE);

  list.innerHTML = `
    <p><strong>${total}</strong> projet(s) trouvé(s).</p>

    ${pageData.map(x => `
      <div class="list-row">
        <h3>${escapeHtml(x.title_fr || "")}</h3>
        ${x.image_url ? `<img class="project-admin-list-image" src="${escapeHtml(x.image_url)}" alt="Aperçu du projet ${escapeHtml(x.title_fr || "")}" loading="lazy">` : '<p class="project-admin-no-image">Aucune photo enregistrée pour ce projet.</p>'}

        <p><strong>English :</strong>
          ${escapeHtml(x.title_en || "")}
        </p>

        <p>${escapeHtml(x.description_fr || "")}</p>
        <p><strong>Catégorie :</strong> ${escapeHtml((projectCategories.find(cat => cat.id === x.category_id) || {}).name_fr || "Non classée")}</p>
        ${x.location ? `<p><strong>Lieu :</strong> ${escapeHtml(x.location)}</p>` : ""}

        <span>${x.is_published ? "Publié" : "Brouillon"}</span>

        <div style="display:flex; gap:10px; align-items:center; flex-wrap:nowrap; margin-top:15px;">

          <button class="btn" data-project-edit="${x.id}"
            style="flex:1; min-width:0;">
            Modifier
          </button>

          <button class="btn" data-project-toggle="${x.id}"
            style="flex:1; min-width:0;">
            ${x.is_published ? "Dépublier" : "Publier"}
          </button>

          <button class="btn delete-btn" data-project-del="${x.id}"
            style="flex:1; min-width:0;">
            Supprimer
          </button>

        </div>
      </div>
    `).join("")}

    <div style="display:flex; align-items:center; justify-content:center; gap:15px; margin-top:20px;">
      <button type="button" class="btn" id="projectsPrevPage"
        ${projectsCurrentPage === 1 ? "disabled" : ""}>
        Précédent
      </button>

      <span>Page ${projectsCurrentPage} / ${totalPages}</span>

      <button type="button" class="btn" id="projectsNextPage"
        ${projectsCurrentPage === totalPages ? "disabled" : ""}>
        Suivant
      </button>
    </div>
  `;

  // PAGINATION
  $("projectsPrevPage").addEventListener("click", () => {
    projectsCurrentPage--;
    loadProjects();
  });

  $("projectsNextPage").addEventListener("click", () => {
    projectsCurrentPage++;
    loadProjects();
  });

  // MODIFIER UN PROJET
  document.querySelectorAll("[data-project-edit]").forEach(button => {
    button.addEventListener("click", () => {
      const project = pageData.find(
        x => String(x.id) === button.dataset.projectEdit
      );

      if (!project) return;

      $("editProjectId").value = project.id;
      $("editProjectTitleFr").value = project.title_fr || "";
      $("editProjectTitleEn").value = project.title_en || "";
      $("editProjectDescriptionFr").value = project.description_fr || "";
      $("editProjectDescriptionEn").value = project.description_en || "";
      $("editProjectCategory").value = project.category_id || "";
      $("editProjectLocation").value = project.location || "";
      $("editProjectCompletedAt").value = project.completed_at || "";
      $("editProjectImage").value = project.image_url || "";
      const editPreview = $("editProjectImagePreview");
      if (editPreview) { editPreview.src = project.image_url || ""; editPreview.hidden = !project.image_url; }

      $("editProjectStatus").textContent = "";
      $("editProjectPanel").hidden = false;

      $("editProjectPanel").scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    });
  });

  // PUBLIER OU DÉPUBLIER UN PROJET
  document.querySelectorAll("[data-project-toggle]").forEach(button => {
    button.addEventListener("click", async () => {
      const project = pageData.find(
        x => String(x.id) === button.dataset.projectToggle
      );

      if (!project) return;

      const { error } = await sb
        .from("projects")
        .update({ is_published: !project.is_published })
        .eq("id", project.id);

      if (error) {
        alert("Erreur : " + error.message);
      } else {
        await loadProjectCategories();
  await loadTechnologyLogosAdmin();
  await loadProjects();
      }
    });
  });

  // SUPPRIMER UN PROJET
  document.querySelectorAll("[data-project-del]").forEach(button => {
    button.addEventListener("click", async () => {
      if (confirm("Voulez-vous vraiment supprimer ce projet ?")) {
        const { error } = await sb
          .from("projects")
          .delete()
          .eq("id", button.dataset.projectDel);

        if (error) {
          alert("Erreur : " + error.message);
        } else {
          alert("Projet supprimé avec succès !");
          await loadProjects();
        }
      }
    });
  });
}

// ===== RECHERCHE DES PROJETS =====

const projectsSearchInput = $("projectsSearch");

if (projectsSearchInput) {
  projectsSearchInput.addEventListener("input", () => {
    projectsCurrentPage = 1;
    loadProjects();
  });
}

 

// ===== CHARGER LES MEMBRES DE L'EQUIPE =====

let teamCurrentPage = 1;
const TEAM_PER_PAGE = 1;

async function loadTeam() {
  const list = $("teamList");
  if (!list) return;

  list.textContent = "Chargement des membres...";

  const { data, error } = await sb
    .from("team_members")
    .select("*")
    .order("display_order", { ascending: true });

  if (error) {
    list.textContent = error.message;
    return;
  }

  const term = ($("teamSearch")?.value || "").trim().toLowerCase();

  const filteredData = (data || []).filter(member => {
    const searchable = [
      member.full_name,
      member.position_fr,
      member.position_en,
      member.expertise_fr,
      member.expertise_en
    ].join(" ").toLowerCase();

    return searchable.includes(term);
  });

  const total = filteredData.length;

  if (total === 0) {
    list.innerHTML = term
      ? "Aucun membre ne correspond à votre recherche."
      : "Aucun membre enregistré.";
    return;
  }

  const totalPages = Math.ceil(total / TEAM_PER_PAGE);

  teamCurrentPage = Math.min(
    Math.max(1, teamCurrentPage),
    totalPages
  );

  const start = (teamCurrentPage - 1) * TEAM_PER_PAGE;
  const pageData = filteredData.slice(start, start + TEAM_PER_PAGE);

  list.innerHTML = `
    <p><strong>${total}</strong> membre(s) trouvé(s).</p>

    ${pageData.map(member => `
      <div class="list-row">
        <h3>${escapeHtml(member.full_name || "")}</h3>

        <p><strong>Fonction :</strong>
          ${escapeHtml(member.position_fr || "")}
        </p>

        <p><strong>Expertise :</strong>
          ${escapeHtml(member.expertise_fr || "")}
        </p>

        <span>${member.is_published ? "Publié" : "Brouillon"}</span>

        <br><br>

        <div style="display:flex; gap:10px; align-items:center; flex-wrap:nowrap; margin-top:15px;">

  <button class="btn" data-team-edit="${member.id}"
    style="flex:1; min-width:0;">
    Modifier
  </button>

  <button class="btn" data-team-toggle="${member.id}"
    style="flex:1; min-width:0;">
    ${member.is_published ? "Dépublier" : "Publier"}
  </button>

  <button class="btn delete-btn" data-team-del="${member.id}"
    style="flex:1; min-width:0;">
    Supprimer
  </button>

</div>
        
      </div>
    `).join("")}

    <div style="display:flex; align-items:center; justify-content:center; gap:15px; margin-top:20px;">
      <button type="button" class="btn" id="teamPrevPage"
        ${teamCurrentPage === 1 ? "disabled" : ""}>
        Précédent
      </button>

      <span>Page ${teamCurrentPage} / ${totalPages}</span>

      <button type="button" class="btn" id="teamNextPage"
        ${teamCurrentPage === totalPages ? "disabled" : ""}>
        Suivant
      </button>
    </div>
  `;

  // PAGINATION
  $("teamPrevPage").addEventListener("click", () => {
    teamCurrentPage--;
    loadTeam();
  });

  $("teamNextPage").addEventListener("click", () => {
    teamCurrentPage++;
    loadTeam();
  });

  // MODIFIER UN MEMBRE
  document.querySelectorAll("[data-team-edit]").forEach(button => {
    button.addEventListener("click", () => {
      const member = pageData.find(
        x => String(x.id) === button.dataset.teamEdit
      );

      if (!member) return;

      $("editTeamId").value = member.id;
      $("editTeamFullName").value = member.full_name || "";
      $("editTeamPositionFr").value = member.position_fr || "";
      $("editTeamPositionEn").value = member.position_en || "";
      $("editTeamBioFr").value = member.bio_fr || "";
      $("editTeamBioEn").value = member.bio_en || "";
      $("editTeamExpertiseFr").value = member.expertise_fr || "";
      $("editTeamExpertiseEn").value = member.expertise_en || "";
      $("editTeamPhotoUrl").value = member.photo_url || "";
      $("editTeamLinkedin").value = member.linkedin_url || "";
      $("editTeamOrder").value = member.display_order || 0;
      $("editTeamPublished").checked = member.is_published;

      $("editTeamStatus").textContent = "";
      $("editTeamPanel").hidden = false;

      $("editTeamPanel").scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    });
  });

  // PUBLIER OU DEPUBLIER UN MEMBRE
  document.querySelectorAll("[data-team-toggle]").forEach(button => {
    button.addEventListener("click", async () => {
      const member = pageData.find(
        x => String(x.id) === button.dataset.teamToggle
      );

      if (!member) return;

      const { error } = await sb
        .from("team_members")
        .update({ is_published: !member.is_published })
        .eq("id", member.id);

      if (error) {
        alert("Erreur : " + error.message);
      } else {
        await loadTeam();
      }
    });
  });

  // SUPPRIMER UN MEMBRE
  document.querySelectorAll("[data-team-del]").forEach(button => {
    button.addEventListener("click", async () => {
      if (confirm("Voulez-vous vraiment supprimer ce membre ?")) {
        const { error } = await sb
          .from("team_members")
          .delete()
          .eq("id", button.dataset.teamDel);

        if (error) {
          alert("Erreur : " + error.message);
        } else {
          alert("Membre supprimé avec succès !");
          await loadTeam();
        }
      }
    });
  });
}

// ===== RECHERCHE DES MEMBRES =====

const teamSearchInput = $("teamSearch");

if (teamSearchInput) {
  teamSearchInput.addEventListener("input", () => {
    teamCurrentPage = 1;
    loadTeam();
  });
}


 async function count(table,id){const {count,error}=await sb.from(table).select("*",{count:"exact",head:true});$(id).textContent=error?"—":count;}

// ===== GESTION DES LOGOS TECHNOLOGIQUES =====
let technologyLogosAdmin = [];

function technologyLogoStoragePath(url) {
  if (!url) return null;
  const marker = "/technology-logos/";
  const index = url.indexOf(marker);
  return index < 0 ? null : decodeURIComponent(url.slice(index + marker.length).split("?")[0]);
}

async function removeTechnologyLogoFile(url) {
  const path = technologyLogoStoragePath(url);
  if (!path) return;
  const { error } = await sb.storage.from("technology-logos").remove([path]);
  if (error) console.warn("Image de logo non supprimée du stockage :", error.message);
}

async function loadTechnologyLogosAdmin() {
  const list = $("technologyLogoList");
  if (!list || !sb) return;
  list.textContent = "Chargement des logos...";
  const { data, error } = await sb.from("technology_logos").select("*")
    .order("display_order", { ascending: true }).order("name", { ascending: true });
  if (error) { list.textContent = "Erreur de chargement : " + error.message; return; }
  technologyLogosAdmin = data || [];
  if (!technologyLogosAdmin.length) { list.textContent = "Aucun logo enregistré."; return; }
  list.innerHTML = technologyLogosAdmin.map(item => `
    <article class="technology-admin-item">
      <div class="technology-admin-image">${item.image_url ? '<img src="' + escapeHtml(item.image_url) + '" alt="">' : '<span>Logo</span>'}</div>
      <div class="technology-admin-info"><strong>${escapeHtml(item.name)}</strong><small>Ordre : ${Number(item.display_order || 0)} · ${item.is_published ? "Publié" : "Masqué"}</small></div>
      <div class="technology-admin-actions">
        <button type="button" class="btn small" data-tech-edit="${item.id}">Modifier</button>
        <button type="button" class="outline small" data-tech-toggle="${item.id}">${item.is_published ? "Masquer" : "Publier"}</button>
        <button type="button" class="delete-btn" data-tech-delete="${item.id}">Supprimer</button>
      </div>
    </article>`).join("");

  list.querySelectorAll("[data-tech-edit]").forEach(button => button.addEventListener("click", () => {
    const item = technologyLogosAdmin.find(row => row.id === button.dataset.techEdit);
    if (!item) return;
    $("technologyLogoId").value = item.id;
    $("technologyLogoName").value = item.name || "";
    $("technologyLogoImageUrl").value = item.image_url || "";
    $("technologyLogoOrder").value = item.display_order || 0;
    $("technologyLogoPublished").checked = !!item.is_published;
    const preview = $("technologyLogoPreview");
    if (item.image_url) { preview.src = item.image_url; preview.hidden = false; }
    else { preview.removeAttribute("src"); preview.hidden = true; }
    $("technologyLogoSubmitBtn").textContent = "Enregistrer les modifications";
    $("technologyLogoCancelBtn").hidden = false;
    status("technologyLogoStatus", "Modification de : " + item.name);
    $("technologyLogoForm").scrollIntoView({ behavior: "smooth", block: "center" });
  }));

  list.querySelectorAll("[data-tech-toggle]").forEach(button => button.addEventListener("click", async () => {
    const item = technologyLogosAdmin.find(row => row.id === button.dataset.techToggle);
    if (!item) return;
    const { error: updateError } = await sb.from("technology_logos").update({ is_published: !item.is_published }).eq("id", item.id);
    if (updateError) { alert("Erreur : " + updateError.message); return; }
    await loadTechnologyLogosAdmin();
  }));

  list.querySelectorAll("[data-tech-delete]").forEach(button => button.addEventListener("click", async () => {
    const item = technologyLogosAdmin.find(row => row.id === button.dataset.techDelete);
    if (!item || !confirm("Supprimer définitivement le logo « " + item.name + " » ?")) return;
    const { error: deleteError } = await sb.from("technology_logos").delete().eq("id", item.id);
    if (deleteError) { alert("Erreur : " + deleteError.message); return; }
    await removeTechnologyLogoFile(item.image_url);
    await loadTechnologyLogosAdmin();
    status("technologyLogoStatus", "Logo supprimé.");
  }));
}

$("technologyLogoFile")?.addEventListener("change", event => {
  const file = event.currentTarget.files?.[0];
  const preview = $("technologyLogoPreview");
  if (!file) return;
  const allowed = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
  if (!allowed.includes(file.type) || file.size > 2 * 1024 * 1024) {
    status("technologyLogoStatus", "Format non accepté ou fichier supérieur à 2 Mo.");
    event.currentTarget.value = "";
    return;
  }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

$("technologyLogoCancelBtn")?.addEventListener("click", () => {
  $("technologyLogoForm").reset();
  $("technologyLogoId").value = "";
  $("technologyLogoImageUrl").value = "";
  $("technologyLogoPreview").removeAttribute("src");
  $("technologyLogoPreview").hidden = true;
  $("technologyLogoSubmitBtn").textContent = "Ajouter le logo";
  $("technologyLogoCancelBtn").hidden = true;
  status("technologyLogoStatus", "");
});

$("technologyLogoForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const id = $("technologyLogoId").value;
  const name = $("technologyLogoName").value.trim();
  const file = $("technologyLogoFile").files?.[0];
  const oldImageUrl = $("technologyLogoImageUrl").value.trim();
  let imageUrl = oldImageUrl;
  if (!id && !file) { status("technologyLogoStatus", "Choisissez une image pour le nouveau logo."); return; }
  if (file) {
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
    if (!allowed.includes(file.type) || file.size > 2 * 1024 * 1024) {
      status("technologyLogoStatus", "Format non accepté ou fichier supérieur à 2 Mo."); return;
    }
    const safeName = file.name.replace(/[^\w.-]/g, "_");
    const path = "logos/" + Date.now() + "-" + safeName;
    status("technologyLogoStatus", "Téléversement du logo...");
    const { error: uploadError } = await sb.storage.from("technology-logos").upload(path, file, {
      contentType: file.type, cacheControl: "3600", upsert: false
    });
    if (uploadError) { status("technologyLogoStatus", "Erreur d'envoi : " + uploadError.message); return; }
    imageUrl = sb.storage.from("technology-logos").getPublicUrl(path).data.publicUrl;
  }
  const payload = {
    name, image_url: imageUrl,
    display_order: Number($("technologyLogoOrder").value) || 0,
    is_published: $("technologyLogoPublished").checked
  };
  const result = id
    ? await sb.from("technology_logos").update(payload).eq("id", id)
    : await sb.from("technology_logos").insert(payload);
  if (result.error) {
    if (file && imageUrl !== oldImageUrl) await removeTechnologyLogoFile(imageUrl);
    status("technologyLogoStatus", "Erreur : " + result.error.message); return;
  }
  if (file && oldImageUrl && oldImageUrl !== imageUrl) await removeTechnologyLogoFile(oldImageUrl);
  status("technologyLogoStatus", id ? "Logo modifié avec succès." : "Logo ajouté avec succès.");
  $("technologyLogoForm").reset();
  $("technologyLogoId").value = "";
  $("technologyLogoImageUrl").value = "";
  $("technologyLogoPreview").removeAttribute("src");
  $("technologyLogoPreview").hidden = true;
  $("technologyLogoSubmitBtn").textContent = "Ajouter le logo";
  $("technologyLogoCancelBtn").hidden = true;
  await loadTechnologyLogosAdmin();
});


 // ===== STATISTIQUES MODIFIABLES DE L'ENTREPRISE =====
 let adminCompanyStats = [];
 async function loadCompanyStatsAdmin() {
   const { data, error } = await sb.from("company_stats").select("*").order("display_order", { ascending: true });
   if (error) { status("companyStatStatus", "Erreur de chargement : " + error.message); return; }
   adminCompanyStats = data || []; renderCompanyStatsAdmin();
 }
 function renderCompanyStatsAdmin() {
   const list = $("companyStatsAdminList"); if (!list) return;
   if (!adminCompanyStats.length) { list.innerHTML = "<p>Aucune statistique enregistrée.</p>"; return; }
   list.innerHTML = adminCompanyStats.map(item => '<article class="social-admin-item"><div class="social-admin-info"><div><strong>' + escapeHtml(item.label_fr) + ' / ' + escapeHtml(item.label_en) + '</strong><p><b>' + Number(item.value).toLocaleString("fr-FR") + '</b></p><small>' + (item.is_published ? "Visible sur le site" : "Masquée du site") + '</small></div></div><div class="social-admin-actions"><button type="button" class="outline" data-stat-edit="' + escapeHtml(item.id) + '">Modifier</button><button type="button" class="outline" data-stat-publish="' + escapeHtml(item.id) + '">' + (item.is_published ? "Masquer" : "Publier") + '</button><button type="button" class="outline social-action-delete" data-stat-delete="' + escapeHtml(item.id) + '">Supprimer</button></div></article>').join("");
 }
 function resetCompanyStatForm() {
   $("companyStatForm")?.reset(); $("companyStatId").value = ""; $("companyStatValue").value = 0; $("companyStatOrder").value = adminCompanyStats.length + 1; $("companyStatPublished").checked = true; $("companyStatSubmitBtn").textContent = "Enregistrer la statistique"; $("companyStatCancelBtn").hidden = true;
 }
 $("companyStatForm")?.addEventListener("submit", async event => {
   event.preventDefault(); const id = $("companyStatId").value; const value = Number($("companyStatValue").value);
   const labelFr = $("companyStatLabelFr").value.trim(), labelEn = $("companyStatLabelEn").value.trim();
   if (!labelFr || !labelEn || !Number.isSafeInteger(value) || value < 0) { status("companyStatStatus", "Vérifiez les libellés et saisissez un nombre entier positif ou nul."); return; }
   const slug = labelFr.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "stat";
   const payload = { label_fr: labelFr, label_en: labelEn, value, display_order: Number($("companyStatOrder").value) || 0, is_published: $("companyStatPublished").checked };
   if (!id) payload.stat_key = slug + "_" + Date.now();
   const button = $("companyStatSubmitBtn"); button.disabled = true; status("companyStatStatus", "Enregistrement...");
   const { error } = id ? await sb.from("company_stats").update(payload).eq("id", id) : await sb.from("company_stats").insert(payload);
   button.disabled = false; if (error) { status("companyStatStatus", "Erreur : " + error.message); return; }
   await loadCompanyStatsAdmin(); resetCompanyStatForm(); status("companyStatStatus", id ? "Statistique modifiée avec succès." : "Statistique ajoutée avec succès.");
 });
 $("companyStatCancelBtn")?.addEventListener("click", resetCompanyStatForm);
 $("companyStatsAdminList")?.addEventListener("click", async event => {
   const edit = event.target.closest("[data-stat-edit]"), publish = event.target.closest("[data-stat-publish]"), remove = event.target.closest("[data-stat-delete]");
   if (edit) {
     const item = adminCompanyStats.find(row => row.id === edit.dataset.statEdit); if (!item) return;
     $("companyStatId").value = item.id; $("companyStatLabelFr").value = item.label_fr || ""; $("companyStatLabelEn").value = item.label_en || ""; $("companyStatValue").value = item.value ?? 0; $("companyStatOrder").value = item.display_order ?? 0; $("companyStatPublished").checked = !!item.is_published; $("companyStatSubmitBtn").textContent = "Enregistrer les modifications"; $("companyStatCancelBtn").hidden = false; $("companyStatForm").scrollIntoView({ behavior: "smooth", block: "center" }); return;
   }
   if (publish) {
     const item = adminCompanyStats.find(row => row.id === publish.dataset.statPublish); if (!item) return;
     const { error } = await sb.from("company_stats").update({ is_published: !item.is_published }).eq("id", item.id);
     if (error) { status("companyStatStatus", "Erreur : " + error.message); return; } await loadCompanyStatsAdmin(); status("companyStatStatus", item.is_published ? "Statistique masquée du site." : "Statistique publiée sur le site."); return;
   }
   if (remove) {
     const item = adminCompanyStats.find(row => row.id === remove.dataset.statDelete); if (!item || !confirm("Supprimer définitivement cette statistique ?")) return;
     const { error } = await sb.from("company_stats").delete().eq("id", item.id);
     if (error) { status("companyStatStatus", "Erreur : " + error.message); return; } await loadCompanyStatsAdmin(); status("companyStatStatus", "Statistique supprimée.");
   }
 });

 // ===== GESTION DE LA NEWSLETTER =====
 let newsletterSubscribersAdmin = [];
 let newsletterSubscribersPage = 1;
 const NEWSLETTER_SUBSCRIBERS_PER_PAGE = 10;

 function renderNewsletterSubscribers() {
   const list = $("newsletterSubscribersList");
   const total = $("newsletterSubscribersTotal");
   const pagination = $("newsletterSubscribersPagination");
   if (!list || !total || !pagination) return;
   const term = ($("newsletterSubscribersSearch")?.value || "").trim().toLowerCase();
   const filtered = newsletterSubscribersAdmin.filter(item =>
     [item.email, item.full_name, item.status].filter(Boolean).join(" ").toLowerCase().includes(term)
   );
   const pages = Math.max(1, Math.ceil(filtered.length / NEWSLETTER_SUBSCRIBERS_PER_PAGE));
   newsletterSubscribersPage = Math.min(Math.max(1, newsletterSubscribersPage), pages);
   const start = (newsletterSubscribersPage - 1) * NEWSLETTER_SUBSCRIBERS_PER_PAGE;
   const current = filtered.slice(start, start + NEWSLETTER_SUBSCRIBERS_PER_PAGE);
   total.textContent = filtered.length + " abonné(s) trouvé(s) · " +
     newsletterSubscribersAdmin.filter(item => item.status === "active").length + " actif(s)";
   list.innerHTML = current.length ? current.map(item =>
     '<article class="newsletter-subscriber-row"><div><strong>' + escapeHtml(item.full_name || "Nom non renseigné") +
     '</strong><span>' + escapeHtml(item.email) + '</span><small>Inscription : ' +
     (item.subscribed_at ? escapeHtml(new Date(item.subscribed_at).toLocaleDateString("fr-FR")) : "—") +
     '</small></div><div class="newsletter-subscriber-actions"><span class="newsletter-status ' +
     (item.status === "active" ? "is-active" : "is-inactive") + '">' +
     (item.status === "active" ? "Actif" : "Désabonné") +
     '</span><button type="button" class="outline small" data-newsletter-toggle="' + item.id + '">' +
     (item.status === "active" ? "Désactiver" : "Réactiver") +
     '</button><button type="button" class="delete-btn" data-newsletter-delete="' + item.id + '">Supprimer</button></div></article>'
   ).join("") : "<p>Aucun abonné ne correspond à votre recherche.</p>";
   pagination.innerHTML = filtered.length ? (
     '<button type="button" data-newsletter-page="' + Math.max(1, newsletterSubscribersPage - 1) + '"' +
     (newsletterSubscribersPage === 1 ? " disabled" : "") + '>Précédent</button><span>Page ' +
     newsletterSubscribersPage + " / " + pages + '</span><button type="button" data-newsletter-page="' +
     Math.min(pages, newsletterSubscribersPage + 1) + '"' +
     (newsletterSubscribersPage === pages ? " disabled" : "") + '>Suivant</button>'
   ) : "";
   const activeCount = newsletterSubscribersAdmin.filter(item => item.status === "active").length;
   if ($("newsletterCount")) $("newsletterCount").textContent = String(activeCount);
 }

 async function loadNewsletterSubscribersAdmin() {
   const list = $("newsletterSubscribersList");
   if (!list || !sb) return;
   list.textContent = "Chargement des abonnés...";
   const { data, error } = await sb.from("newsletter_subscribers")
     .select("id,email,full_name,status,subscribed_at,created_at")
     .order("created_at", { ascending: false }).limit(2000);
   if (error) { list.textContent = "Erreur : " + error.message; return; }
   newsletterSubscribersAdmin = data || [];
   newsletterSubscribersPage = 1;
   renderNewsletterSubscribers();
 }

 async function loadNewsletterCampaignsAdmin() {
   const list = $("newsletterCampaignsList");
   if (!list || !sb) return;
   const { data, error } = await sb.from("newsletter_campaigns").select("*")
     .order("created_at", { ascending: false }).limit(20);
   if (error) { list.textContent = "Erreur : " + error.message; return; }
   const campaigns = data || [];
   list.innerHTML = campaigns.length ? campaigns.map(item =>
     '<article class="newsletter-campaign-row"><div><strong>' + escapeHtml(item.subject) +
     '</strong><small>' + (item.created_at ? escapeHtml(new Date(item.created_at).toLocaleString("fr-FR")) : "") +
     '</small><span>' + Number(item.sent_count || 0) + ' envoyé(s) · ' + Number(item.failed_count || 0) +
     ' échec(s) · ' + Number(item.total_recipients || 0) + ' destinataire(s)</span></div><div class="newsletter-subscriber-actions"><span class="newsletter-status ' +
     (item.status === "sent" ? "is-active" : (item.status === "failed" || item.status === "partial" ? "is-inactive" : "")) +
     '">' + ({draft:"Brouillon",sending:"En cours",sent:"Envoyée",partial:"Partielle",failed:"Échec"}[item.status] || escapeHtml(item.status)) +
     '</span>' + (item.status === "draft" ? '<button type="button" class="btn small" data-newsletter-send="' + item.id + '">Envoyer cette campagne</button>' : '') +
     '</div></article>'
   ).join("") : "<p>Aucune campagne enregistrée pour le moment.</p>";
 }

 async function sendNewsletterCampaign(campaignId) {
   if (!sb || !campaignId) return;
   const { data: userData, error: userError } = await sb.auth.getUser();
   if (userError || !userData.user) {
     status("newsletterCampaignStatus", "Votre session a expiré. Reconnectez-vous.");
     return;
   }
   const confirmed = confirm("Confirmer l’envoi de cette campagne à TOUS les abonnés actifs ? Cette action enverra réellement les e-mails.");
   if (!confirmed) return;
   const button = document.querySelector('[data-newsletter-send="' + campaignId + '"]');
   if (button) button.disabled = true;
   status("newsletterCampaignStatus", "Envoi de la campagne en cours…");
   try {
     const { data, error } = await sb.functions.invoke("newsletter", {
       body: { action: "send", campaign_id: campaignId }
     });
     if (error) throw error;
     if (data?.error) throw new Error(data.error);
     status("newsletterCampaignStatus", "Campagne terminée : " + Number(data.sent || 0) +
       " e-mail(s) envoyé(s), " + Number(data.failed || 0) + " échec(s).");
     await loadNewsletterCampaignsAdmin();
     await loadNewsletterSubscribersAdmin();
   } catch (error) {
     status("newsletterCampaignStatus", "Envoi non terminé : " + (error.message || "erreur inconnue") +
       ". Vérifiez la configuration e-mail et l’historique.");
     await loadNewsletterCampaignsAdmin();
   } finally {
     if (button) button.disabled = false;
   }
 }

 $("newsletterCampaignsList")?.addEventListener("click", event => {
   const button = event.target.closest("[data-newsletter-send]");
   if (button) sendNewsletterCampaign(button.dataset.newsletterSend);
 });
 $("newsletterSubscribersSearch")?.addEventListener("input", () => {
   newsletterSubscribersPage = 1;
   renderNewsletterSubscribers();
 });
 $("newsletterSubscribersPagination")?.addEventListener("click", event => {
   const button = event.target.closest("button[data-newsletter-page]");
   if (!button || button.disabled) return;
   newsletterSubscribersPage = Number(button.dataset.newsletterPage);
   renderNewsletterSubscribers();
 });
 $("newsletterSubscribersList")?.addEventListener("click", async event => {
   const toggle = event.target.closest("[data-newsletter-toggle]");
   const remove = event.target.closest("[data-newsletter-delete]");
   if (toggle) {
     const item = newsletterSubscribersAdmin.find(row => row.id === toggle.dataset.newsletterToggle);
     if (!item) return;
     const nextStatus = item.status === "active" ? "unsubscribed" : "active";
     const { error } = await sb.from("newsletter_subscribers").update({
       status: nextStatus,
       unsubscribed_at: nextStatus === "unsubscribed" ? new Date().toISOString() : null,
       updated_at: new Date().toISOString()
     }).eq("id", item.id);
     if (error) { status("newsletterSubscribersStatus", "Erreur : " + error.message); return; }
     status("newsletterSubscribersStatus", nextStatus === "active" ? "Abonné réactivé." : "Abonnement désactivé.");
     await loadNewsletterSubscribersAdmin();
   }
   if (remove) {
     const item = newsletterSubscribersAdmin.find(row => row.id === remove.dataset.newsletterDelete);
     if (!item || !confirm("Supprimer définitivement l’abonné " + item.email + " ?")) return;
     const { error } = await sb.from("newsletter_subscribers").delete().eq("id", item.id);
     if (error) { status("newsletterSubscribersStatus", "Erreur : " + error.message); return; }
     status("newsletterSubscribersStatus", "Abonné supprimé.");
     await loadNewsletterSubscribersAdmin();
   }
 });

 $("newsletterCampaignForm")?.addEventListener("submit", async event => {
   event.preventDefault();
   if (!sb) return;
   const subjectValue = $("newsletterSubject").value.trim();
   const bodyValue = $("newsletterBody").value.trim();
   if (!subjectValue || !bodyValue) {
     status("newsletterCampaignStatus", "Renseignez l’objet et le message.");
     return;
   }
   const { data: userData, error: userError } = await sb.auth.getUser();
   if (userError || !userData.user) {
     status("newsletterCampaignStatus", "Votre session a expiré. Reconnectez-vous.");
     return;
   }
   const button = $("newsletterSaveDraftBtn");
   button.disabled = true;
   status("newsletterCampaignStatus", "Enregistrement du brouillon… Aucun e-mail ne sera envoyé.");
   try {
     const { data: campaign, error: insertError } = await sb.from("newsletter_campaigns").insert({
       subject: subjectValue,
       preview_text: $("newsletterPreview").value.trim() || null,
       body: bodyValue,
       status: "draft",
       created_by: userData.user.id
     }).select("*").single();
     if (insertError) throw insertError;
     status("newsletterCampaignStatus", "Brouillon enregistré avec succès. Aucun e-mail n’a été envoyé.");
     $("newsletterCampaignForm").reset();
     await loadNewsletterCampaignsAdmin();
   } catch (error) {
     status("newsletterCampaignStatus", "Impossible d’enregistrer le brouillon : " + (error.message || "erreur inconnue"));
   } finally {
     button.disabled = false;
   }
 });
 async function loadNewsletterAdmin() {
   await Promise.all([loadNewsletterSubscribersAdmin(), loadNewsletterCampaignsAdmin()]);
 }


async function refresh() {
  await loadCompanySettings();
  await loadSocialLinksAdmin();
  await loadWhatsappMessagesAdmin();
  await Promise.all([
    count("quote_requests", "quotesCount"),
    count("applications", "appsCount")
  ]);

  await loadServices();
  await loadProjectCategories();
  await loadProjects();
  await loadTeam();
   await loadAcademyCourseAdmin();
  await loadAcademyRegistrationsAdmin();
  await loadTechnologyLogosAdmin();
  await loadCompanyStatsAdmin();
  await loadNewsletterAdmin();

  await loadRecent("quote_requests", "quotesList");
}
// CHARGER LES SERVICES
 
// CHARGER LES SERVICES

let servicesCurrentPage = 1;
const SERVICES_PER_PAGE = 1;


// ===== CHARGER LES SERVICES =====

async function loadServices() {
  const list = $("servicesList");
  if (!list) return;

  list.textContent = "Chargement des services...";

  const { data, error } = await sb
    .from("services")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    list.textContent = error.message;
    return;
  }

  const term = ($("servicesSearch")?.value || "").trim().toLowerCase();

  const filteredData = (data || []).filter(service => {
    const searchable = [
      service.title_fr,
      service.title_en,
      service.description_fr,
      service.description_en
    ].join(" ").toLowerCase();

    return searchable.includes(term);
  });

  const total = filteredData.length;

  if (total === 0) {
    list.innerHTML = term
      ? "Aucun service ne correspond à votre recherche."
      : "Aucun service enregistré.";
    return;
  }

  const totalPages = Math.ceil(total / SERVICES_PER_PAGE);

  servicesCurrentPage = Math.min(
    Math.max(1, servicesCurrentPage),
    totalPages
  );

  const start = (servicesCurrentPage - 1) * SERVICES_PER_PAGE;
  const pageData = filteredData.slice(start, start + SERVICES_PER_PAGE);

  list.innerHTML = `
    <p><strong>${total}</strong> service(s) trouvé(s).</p>

    ${pageData.map(x => `
      <div class="list-row">
        ${x.image_url ? `<img class="service-admin-list-image" src="${escapeHtml(x.image_url)}" alt="Photo de ${escapeHtml(x.title_fr || "service")}" loading="lazy">` : ""}
        <h3>${escapeHtml(x.title_fr || "")}</h3>

        <p><strong>English :</strong> ${escapeHtml(x.title_en || "")}</p>

        <button type="button" class="service-admin-description-toggle" aria-expanded="false">
          <span>Voir les descriptions</span>
          <span class="team-journey-arrow">⌄</span>
        </button>
        <div class="service-admin-description-content" hidden>
          <p><strong>Description FR :</strong> ${escapeHtml(x.description_fr || "Non renseignée")}</p>
          <p><strong>Description EN :</strong> ${escapeHtml(x.description_en || "Not provided")}</p>
        </div>

        <span>${x.is_published ? "Publié" : "Brouillon"}</span>

        <div style="display:flex; gap:10px; align-items:center; flex-wrap:nowrap; margin-top:15px;">

          <button class="btn" data-edit="${x.id}"
            style="flex:1; min-width:0;">
            Modifier
          </button>

          <button class="btn" data-toggle="${x.id}"
            style="flex:1; min-width:0;">
            ${x.is_published ? "Dépublier" : "Publier"}
          </button>

          <button class="btn delete-btn" data-del="${x.id}"
            style="flex:1; min-width:0;">
            Supprimer
          </button>

        </div>
      </div>
    `).join("")}

    <div style="display:flex; align-items:center; justify-content:center; gap:15px; margin-top:20px;">
      <button type="button" class="btn" id="servicesPrevPage"
        ${servicesCurrentPage === 1 ? "disabled" : ""}>
        Précédent
      </button>

      <span>Page ${servicesCurrentPage} / ${totalPages}</span>

      <button type="button" class="btn" id="servicesNextPage"
        ${servicesCurrentPage === totalPages ? "disabled" : ""}>
        Suivant
      </button>
    </div>
  `;

  // PAGINATION
  $("servicesPrevPage").addEventListener("click", () => {
    servicesCurrentPage--;
    loadServices();
  });

  $("servicesNextPage").addEventListener("click", () => {
    servicesCurrentPage++;
    loadServices();
  });

  // MODIFIER UN SERVICE
  document.querySelectorAll("[data-edit]").forEach(button => {
    button.addEventListener("click", () => {
      const service = pageData.find(
        x => String(x.id) === button.dataset.edit
      );

      if (!service) return;

      $("editServiceId").value = service.id;
      $("editTitleFr").value = service.title_fr || "";
      $("editTitleEn").value = service.title_en || "";
      $("editDescriptionFr").value = service.description_fr || "";
      $("editDescriptionEn").value = service.description_en || "";
      $("editServiceImageFile").value = "";
      const servicePreview = $("editServiceImagePreview");
      servicePreview.src = service.image_url || "";
      servicePreview.hidden = !service.image_url;

      $("editServiceStatus").textContent = "";
      $("editServicePanel").hidden = false;

      $("editServicePanel").scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    });
  });

  // PUBLIER OU DÉPUBLIER
  document.querySelectorAll("[data-toggle]").forEach(button => {
    button.addEventListener("click", async () => {
      const service = pageData.find(
        x => String(x.id) === button.dataset.toggle
      );

      if (!service) return;

      const { error } = await sb
        .from("services")
        .update({ is_published: !service.is_published })
        .eq("id", service.id);

      if (error) {
        alert("Erreur : " + error.message);
      } else {
        await loadServices();
      }
    });
  });

  // SUPPRIMER UN SERVICE
  document.querySelectorAll("[data-del]").forEach(button => {
    button.addEventListener("click", async () => {
      if (confirm("Voulez-vous vraiment supprimer ce service ?")) {
        const { error } = await sb
          .from("services")
          .delete()
          .eq("id", button.dataset.del);

        if (error) {
          alert("Erreur : " + error.message);
        } else {
          alert("Service supprimé avec succès !");
          await loadServices();
        }
      }
    });
  });
}


// OUVRIR / FERMER LES DESCRIPTIONS DES SERVICES DANS L'ADMINISTRATION
document.addEventListener("click", event => {
  const button = event.target.closest(".service-admin-description-toggle");
  if (!button) return;
  const content = button.nextElementSibling;
  if (!content) return;
  const isOpen = button.getAttribute("aria-expanded") === "true";
  content.hidden = isOpen;
  button.setAttribute("aria-expanded", String(!isOpen));
  button.querySelector("span:first-child").textContent = isOpen ? "Voir les descriptions" : "Fermer les descriptions";
  button.querySelector(".team-journey-arrow").textContent = isOpen ? "⌄" : "⌃";
});

// ===== RECHERCHE DES SERVICES =====

const servicesSearchInput = $("servicesSearch");

if (servicesSearchInput) {
  servicesSearchInput.addEventListener("input", () => {
    servicesCurrentPage = 1;
    loadServices();
  });
}






 

// ===== MESSAGES ET DEMANDES DE DEVIS : RECHERCHE + PAGINATION =====

window.kbemRecentState = window.kbemRecentState || {
  messages: { data: [], page: 1 },
  quotes: { data: [], page: 1 }
};

function renderRecent(key) {
  const isMessages = key === "messages";
  const listId = isMessages ? "messagesList" : "quotesList";
  const searchId = isMessages ? "messagesSearch" : "quotesSearch";
  const totalId = isMessages ? "messagesTotal" : "quotesTotal";
  const paginationId = isMessages ? "messagesPagination" : "quotesPagination";

  const state = window.kbemRecentState[key];
  const list = $(listId);
  const search = $(searchId);
  const total = $(totalId);
  const pagination = $(paginationId);

  if (!list || !search || !total || !pagination) return;

  const term = search.value.trim().toLowerCase();

  const filtered = state.data.filter(x => {
    const text = [
      x.full_name,
      x.email,
      x.phone,
      x.company,
      x.subject,
      x.service,
      x.message,
      x.description
    ].filter(Boolean).join(" ").toLowerCase();

    return text.includes(term);
  });

  const perPage = 1;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));

  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * perPage;
  const current = filtered.slice(start, start + perPage);

  total.textContent = filtered.length + " demande(s) trouvée(s)";

  list.innerHTML = current.length
  ? current.map(x => `
      <div class="list-row">

        <b>${escapeHtml(x.full_name || "Nom non renseigné")}</b>
        <span>${escapeHtml(x.email || "")}</span>
        <small>${escapeHtml(x.phone || "")}</small>
        <small>${escapeHtml(x.company || "")}</small>
        <small>${escapeHtml(x.subject || x.service || "")}</small>

      

        <details class="request-details">
          <summary>Voir les détails</summary>

          <div class="request-details-content">
            <p><strong>Nom :</strong> ${escapeHtml(x.full_name)}</p>
            <p><strong>Email :</strong> ${escapeHtml(x.email)}</p>
            <p><strong>Téléphone :</strong> ${escapeHtml(x.phone)}</p>
            <p><strong>Entreprise :</strong> ${escapeHtml(x.company)}</p>
            <p><strong>Sujet :</strong> ${escapeHtml(x.subject || x.service)}</p>
            <p><strong>Message / Description :</strong></p>
            <p>${escapeHtml(x.message || x.description)}</p>
            <p><strong>Date de réception :</strong>
              ${x.created_at ? escapeHtml(new Date(x.created_at).toLocaleString("fr-FR")) : "Non renseignée"}
            </p>
          </div>
        </details>

      </div>
    `).join("")
  : "<p>Aucune demande trouvée.</p>";

  pagination.innerHTML = filtered.length > 0 ? `
    <button type="button" data-page="${Math.max(1, state.page - 1)}"
      ${state.page === 1 ? "disabled" : ""}>Précédent</button>
    <span>Page ${state.page} / ${totalPages}</span>
    <button type="button" data-page="${Math.min(totalPages, state.page + 1)}"
      ${state.page === totalPages ? "disabled" : ""}>Suivant</button>
  ` : "";
}

async function loadRecent(table, id) {
  const key = id === "messagesList" ? "messages" : "quotes";
  const state = window.kbemRecentState[key];

  const list = $(id);
  if (!list) return;

  list.textContent = "Chargement...";

  const { data, error } = await sb
    .from(table)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    list.textContent = error.message;
    return;
  }

  state.data = data || [];
  state.page = 1;

  const searchId = key === "messages" ? "messagesSearch" : "quotesSearch";
  const paginationId = key === "messages" ? "messagesPagination" : "quotesPagination";
  const search = $(searchId);
  const pagination = $(paginationId);

  if (search && !search.dataset.listenerAdded) {
    search.addEventListener("input", () => {
      state.page = 1;
      renderRecent(key);
    });
    search.dataset.listenerAdded = "true";
  }

  if (pagination && !pagination.dataset.listenerAdded) {
    pagination.addEventListener("click", event => {
      const button = event.target.closest("button[data-page]");
      if (!button || button.disabled) return;

      state.page = Number(button.dataset.page);
      renderRecent(key);
    });
    pagination.dataset.listenerAdded = "true";
  }

  renderRecent(key);
}

// Téléversement des photos des services dans le bucket public déjà utilisé par les réalisations.
async function uploadServiceImage(file) {
  if (!file) return null;
  if (!file.type || !file.type.startsWith("image/")) {
    throw new Error("Veuillez sélectionner un fichier image valide.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("La photo ne doit pas dépasser 5 Mo.");
  }
  const safeName = file.name.replace(/[^\w.-]/g, "_");
  const path = `services/${Date.now()}-${safeName}`;
  const { error } = await sb.storage.from("imageProjet").upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false
  });
  if (error) throw error;
  return sb.storage.from("imageProjet").getPublicUrl(path).data.publicUrl;
}

const serviceImageInput = $("serviceImageFile");
serviceImageInput?.addEventListener("change", () => {
  const file = serviceImageInput.files?.[0];
  const preview = $("serviceImagePreview");
  if (!file) { preview.hidden = true; preview.removeAttribute("src"); return; }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

const editServiceImageInput = $("editServiceImageFile");
editServiceImageInput?.addEventListener("change", () => {
  const file = editServiceImageInput.files?.[0];
  const preview = $("editServiceImagePreview");
  if (!file) return;
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

$("serviceForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const submitButton = e.target.querySelector('button[type="submit"], button:not([type])');
  if (submitButton) submitButton.disabled = true;
  try {
    let imageUrl = null;
    const imageFile = $("serviceImageFile").files?.[0];
    if (imageFile) {
      status("serviceStatus", "Téléversement de la photo en cours...");
      imageUrl = await uploadServiceImage(imageFile);
    }
    const payload = {
      title_fr: f.get("title_fr"),
      title_en: f.get("title_en"),
      description_fr: f.get("description_fr"),
      description_en: f.get("description_en"),
      image_url: imageUrl,
      is_published: f.get("is_published") === "on"
    };
    const { error } = await sb.from("services").insert(payload);
    if (error) throw error;
    status("serviceStatus", "Service enregistré avec succès.");
    e.target.reset();
    $("serviceImagePreview").hidden = true;
    $("serviceImagePreview").removeAttribute("src");
    await loadServices();
  } catch (error) {
    status("serviceStatus", "Erreur : " + error.message);
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

// APERÇU DE LA PHOTO DU NOUVEAU PROJET
$("projectImageFile")?.addEventListener("change", event => {
  const file = event.currentTarget.files?.[0];
  const preview = $("projectImagePreview");
  if (!preview) return;
  if (!file) { preview.removeAttribute("src"); preview.hidden = true; return; }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

// APERÇU DE LA NOUVELLE PHOTO D'UN PROJET EN MODIFICATION
$("editProjectImageFile")?.addEventListener("change", event => {
  const file = event.currentTarget.files?.[0];
  const preview = $("editProjectImagePreview");
  if (!preview) return;
  if (file) { preview.src = URL.createObjectURL(file); preview.hidden = false; }
  else {
    const currentUrl = $("editProjectImage")?.value || "";
    if (currentUrl) { preview.src = currentUrl; preview.hidden = false; }
    else { preview.removeAttribute("src"); preview.hidden = true; }
  }
});

// ENREGISTRER UN PROJET

$("projectForm").addEventListener("submit", async e => {
  e.preventDefault();

  const f = new FormData(e.target);

  // ENVOI AUTOMATIQUE DE LA PHOTO
  const photoFile = $("projectImageFile").files[0];
  let imageUrl = $("projectImageUrl").value.trim();

  if (photoFile) {
    status("projectStatus", "Envoi de la photo en cours...");

    const fileName = `projects/${Date.now()}-${photoFile.name.replace(/[^\w.-]/g, "_")}`;

    const { error: uploadError } = await sb.storage
      .from("imageProjet")
      .upload(fileName, photoFile);

    if (uploadError) {
      status("projectStatus", "Erreur photo : " + uploadError.message);
      return;
    }

    const { data: publicData } = sb.storage
      .from("imageProjet")
      .getPublicUrl(fileName);

    imageUrl = publicData.publicUrl;
  }

  const payload = {
    title: f.get("title_fr"),
    title_fr: f.get("title_fr"),
    title_en: f.get("title_en"),
    description_fr: f.get("description_fr"),
    description_en: f.get("description_en"),
    category_id: f.get("category_id") || null,
    location: f.get("location") || null,
    completed_at: f.get("completed_at") || null,
    image_url: imageUrl,
    is_published: f.get("is_published") === "on"
  };

  console.log("DONNÉES DU PROJET :", payload);

  const { data, error } = await sb
    .from("projects")
    .insert(payload)
    .select();

  console.log("RÉSULTAT SUPABASE :", { data, error });

  status("projectStatus", error ? error.message : "Projet enregistré avec succès.");

  if (!error) {
    e.target.reset();
    await loadProjects();
  }
});

// ===== GESTION DE LA PRESENTATION =====

async function loadAboutSection() {
  const key = $("aboutSectionKey").value;

  $("aboutSectionsStatus").textContent = "Chargement...";

  const { data, error } = await sb
    .from("about_sections")
    .select("*")
    .eq("section_key", key)
    .single();

  if (error) {
    $("aboutSectionsStatus").textContent = "Erreur : " + error.message;
    return;
  }

  $("aboutTitleFr").value = data.title_fr || "";
  $("aboutTitleEn").value = data.title_en || "";
  $("aboutContentFr").value = data.content_fr || "";
  $("aboutContentEn").value = data.content_en || "";

  $("aboutSectionsStatus").textContent = "";
}

$("aboutSectionKey").addEventListener("change", loadAboutSection);

$("aboutSectionsForm").addEventListener("submit", async event => {
  event.preventDefault();

  const key = $("aboutSectionKey").value;

  const updates = {
    title_fr: $("aboutTitleFr").value.trim(),
    title_en: $("aboutTitleEn").value.trim(),
    content_fr: $("aboutContentFr").value.trim(),
    content_en: $("aboutContentEn").value.trim()
  };

  $("aboutSectionsStatus").textContent = "Enregistrement en cours...";

  const { error } = await sb
    .from("about_sections")
    .update(updates)
    .eq("section_key", key);

  if (error) {
    $("aboutSectionsStatus").textContent = "Erreur : " + error.message;
    return;
  }

  $("aboutSectionsStatus").textContent = "Section mise à jour avec succès !";
});

loadAboutSection();
 // ===== GESTION DES VALEURS ET OBJECTIFS =====

async function loadAboutItems() {
  const list = $("aboutItemsList");

  list.textContent = "Chargement...";

  const { data, error } = await sb
    .from("about_items")
    .select("*")
    .order("category")
    .order("display_order", { ascending: true });
 console.log("REPONSE ABOUT ITEMS :", data);
console.log("ERREUR ABOUT ITEMS :", error);

  if (error) {
    list.textContent = "Erreur : " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    list.textContent = "Aucun élément enregistré.";
    return;
  }

  list.innerHTML = data.map(item => `
    <div class="admin-list-item">
      <h3>${escapeHtml(item.title_fr)}</h3>
      <p>${item.category === "value" ? "Valeur" : "Objectif stratégique"}</p>
      <p>${item.is_published ? "Publié" : "Non publié"}</p>
      <button type="button" data-about-edit="${item.id}">Modifier</button>
      <button type="button" data-about-delete="${item.id}">Supprimer</button>
    </div>
  `).join("");
}

// AJOUTER OU MODIFIER UN ELEMENT

$("aboutItemsForm").addEventListener("submit", async event => {
  event.preventDefault();

  const id = $("aboutItemId").value;

  const payload = {
    category: $("aboutItemCategory").value,
    title_fr: $("aboutItemTitleFr").value.trim(),
    title_en: $("aboutItemTitleEn").value.trim(),
    description_fr: $("aboutItemDescriptionFr").value.trim(),
    description_en: $("aboutItemDescriptionEn").value.trim(),
    display_order: Number($("aboutItemOrder").value) || 0,
    is_published: $("aboutItemPublished").checked
  };

  $("aboutItemsStatus").textContent = "Enregistrement en cours...";

  let result;

  if (id) {
    result = await sb.from("about_items").update(payload).eq("id", id);
  } else {
    result = await sb.from("about_items").insert(payload);
  }

  if (result.error) {
    $("aboutItemsStatus").textContent = "Erreur : " + result.error.message;
    return;
  }

  $("aboutItemsStatus").textContent = id
    ? "Modification enregistrée avec succès !"
    : "Élément ajouté avec succès !";

  $("aboutItemsForm").reset();
  $("aboutItemId").value = "";
  $("aboutItemOrder").value = 0;
  $("aboutItemPublished").checked = true;

  await loadAboutItems();
});

// MODIFIER UN ELEMENT EXISTANT

$("aboutItemsList").addEventListener("click", async event => {
  const editButton = event.target.closest("[data-about-edit]");
  const deleteButton = event.target.closest("[data-about-delete]");

  if (editButton) {
    const id = editButton.dataset.aboutEdit;

    const { data, error } = await sb
      .from("about_items")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      $("aboutItemsStatus").textContent = "Erreur : " + error.message;
      return;
    }

    $("aboutItemId").value = data.id;
    $("aboutItemCategory").value = data.category;
    $("aboutItemTitleFr").value = data.title_fr || "";
    $("aboutItemTitleEn").value = data.title_en || "";
    $("aboutItemDescriptionFr").value = data.description_fr || "";
    $("aboutItemDescriptionEn").value = data.description_en || "";
    $("aboutItemOrder").value = data.display_order || 0;
    $("aboutItemPublished").checked = data.is_published;

    $("aboutItemsStatus").textContent = "Modification de : " + data.title_fr;
  }

  if (deleteButton) {
    const id = deleteButton.dataset.aboutDelete;

    if (!confirm("Voulez-vous vraiment supprimer cet élément ?")) return;

    const { error } = await sb
      .from("about_items")
      .delete()
      .eq("id", id);

    if (error) {
      $("aboutItemsStatus").textContent = "Erreur : " + error.message;
      return;
    }

    $("aboutItemsStatus").textContent = "Élément supprimé.";
    await loadAboutItems();
  }
});
// ===== GESTION DE POURQUOI NOUS CHOISIR =====

async function loadWhyChooseUs() {
  const list = $("whyChooseList");
  list.textContent = "Chargement...";

  const { data, error } = await sb
    .from("why_choose_us")
    .select("*")
    .order("display_order", { ascending: true });

  if (error) {
    list.textContent = "Erreur : " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    list.textContent = "Aucune raison enregistrée.";
    return;
  }

  list.innerHTML = data.map(item => `
    <div class="admin-list-item">
      <h3>${escapeHtml(item.title_fr)}</h3>
      <p>${item.is_published ? "Publié" : "Non publié"}</p>
      <button type="button" data-why-edit="${item.id}">Modifier</button>
      <button type="button" data-why-delete="${item.id}">Supprimer</button>
    </div>
  `).join("");
}

loadWhyChooseUs();
 // AJOUTER OU MODIFIER UNE RAISON

$("whyChooseForm").addEventListener("submit", async event => {
  event.preventDefault();

  const id = $("whyChooseId").value;

  const payload = {
    title_fr: $("whyTitleFr").value.trim(),
    title_en: $("whyTitleEn").value.trim(),
    description_fr: $("whyDescriptionFr").value.trim(),
    description_en: $("whyDescriptionEn").value.trim(),
    display_order: Number($("whyOrder").value) || 0,
    is_published: $("whyPublished").checked
  };

  $("whyStatus").textContent = "Enregistrement en cours...";

  let result;

  if (id) {
    result = await sb.from("why_choose_us").update(payload).eq("id", id);
  } else {
    result = await sb.from("why_choose_us").insert(payload);
  }

  if (result.error) {
    $("whyStatus").textContent = "Erreur : " + result.error.message;
    return;
  }

  $("whyStatus").textContent = id
    ? "Modification enregistrée avec succès !"
    : "Raison ajoutée avec succès !";

  $("whyChooseForm").reset();
  $("whyChooseId").value = "";
  $("whyOrder").value = 0;
  $("whyPublished").checked = true;

  await loadWhyChooseUs();
});
// MODIFIER OU SUPPRIMER UNE RAISON

$("whyChooseList").addEventListener("click", async event => {
  const editButton = event.target.closest("[data-why-edit]");
  const deleteButton = event.target.closest("[data-why-delete]");

  if (editButton) {
    const id = editButton.dataset.whyEdit;

    const { data, error } = await sb
      .from("why_choose_us")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      $("whyStatus").textContent = "Erreur : " + error.message;
      return;
    }

    $("whyChooseId").value = data.id;
    $("whyTitleFr").value = data.title_fr || "";
    $("whyTitleEn").value = data.title_en || "";
    $("whyDescriptionFr").value = data.description_fr || "";
    $("whyDescriptionEn").value = data.description_en || "";
    $("whyOrder").value = data.display_order || 0;
    $("whyPublished").checked = data.is_published;

    $("whyStatus").textContent = "Modification de : " + data.title_fr;
  }

  if (deleteButton) {
    const id = deleteButton.dataset.whyDelete;

    if (!confirm("Voulez-vous vraiment supprimer cette raison ?")) return;

    const { error } = await sb
      .from("why_choose_us")
      .delete()
      .eq("id", id);

    if (error) {
      $("whyStatus").textContent = "Erreur : " + error.message;
      return;
    }

    $("whyStatus").textContent = "Raison supprimée.";
    await loadWhyChooseUs();
  }
});
 
loadAboutItems();
 // ===== ENREGISTRER UN MEMBRE DE L'EQUIPE =====

$("teamForm").addEventListener("submit", async event => {
  event.preventDefault();

 
// TELEVERSEMENT DE LA PHOTO
const photoFile = $("teamPhotoFile").files[0];
let photoUrl = $("teamPhotoUrl").value.trim();

if (photoFile) {
  $("teamStatus").textContent = "Envoi de la photo en cours...";

  const fileName = `team/${Date.now()}-${photoFile.name.replace(/[^\w.-]/g, "_")}`;

  const { error: uploadError } = await sb.storage
 .from("Team_pictures")
    .upload(fileName, photoFile);

  if (uploadError) {
    $("teamStatus").textContent = "Erreur photo : " + uploadError.message;
    return;
  }

  const { data: publicData } = sb.storage
   .from("Team_pictures")
    .getPublicUrl(fileName);

  photoUrl = publicData.publicUrl;
}
  const payload = {
    full_name: $("teamFullName").value.trim(),
    position_fr: $("teamPositionFr").value.trim(),
    position_en: $("teamPositionEn").value.trim(),
    bio_fr: $("teamBioFr").value.trim(),
    bio_en: $("teamBioEn").value.trim(),
    expertise_fr: $("teamExpertiseFr").value.trim(),
    expertise_en: $("teamExpertiseEn").value.trim(),
  photo_url: photoUrl,
    linkedin_url: $("teamLinkedin").value.trim(),
    display_order: Number($("teamOrder").value) || 0,
    is_published: $("teamPublished").checked
  };

  $("teamStatus").textContent = "Enregistrement en cours...";

  const { error } = await sb
    .from("team_members")
    .insert(payload);

  if (error) {
    $("teamStatus").textContent = "Erreur : " + error.message;
    return;
  }

  $("teamStatus").textContent = "Membre enregistré avec succès !";

  $("teamForm").reset();

  $("teamOrder").value = 0;

  await loadTeam();
});



$("editTeamForm").addEventListener("submit", async event => {
  event.preventDefault();
 const photoFile = $("editTeamPhotoFile").files[0];
let photoUrl = $("editTeamPhotoUrl").value.trim();

if (photoFile) {
  $("editTeamStatus").textContent = "Envoi de la nouvelle photo en cours...";

  const fileName = `team/${Date.now()}-${photoFile.name.replace(/[^\w.-]/g, "_")}`;

  const { error: uploadError } = await sb.storage
.from("Team_pictures")
    .upload(fileName, photoFile);

  if (uploadError) {
    $("editTeamStatus").textContent = "Erreur photo : " + uploadError.message;
    return;
  }

  const { data: publicData } = sb.storage
.from("Team_pictures")
    .getPublicUrl(fileName);

  photoUrl = publicData.publicUrl;
}

  const id = $("editTeamId").value;

  const updates = {
    full_name: $("editTeamFullName").value.trim(),
    position_fr: $("editTeamPositionFr").value.trim(),
    position_en: $("editTeamPositionEn").value.trim(),
    bio_fr: $("editTeamBioFr").value.trim(),
    bio_en: $("editTeamBioEn").value.trim(),
    expertise_fr: $("editTeamExpertiseFr").value.trim(),
    expertise_en: $("editTeamExpertiseEn").value.trim(),
  photo_url: photoUrl,
    linkedin_url: $("editTeamLinkedin").value.trim(),
    display_order: Number($("editTeamOrder").value) || 0,
    is_published: $("editTeamPublished").checked
  };

  $("editTeamStatus").textContent = "Enregistrement en cours...";

  const { error } = await sb
    .from("team_members")
    .update(updates)
    .eq("id", id);

  if (error) {
    $("editTeamStatus").textContent = "Erreur : " + error.message;
    return;
  }

  $("editTeamPanel").hidden = true;

  showSuccessPopup("Les informations du membre ont été mises à jour avec succès.");

  await loadTeam();
});

 function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 function showSuccessPopup(message) {
  const overlay = document.createElement("div");
  overlay.className = "success-popup-overlay";

  overlay.innerHTML = `
    <div class="success-popup">
      <div class="success-icon">✓</div>
      <h2>Modification réussie !</h2>
      <p class="success-popup-message"></p>
      <button class="success-popup-close">Parfait, merci</button>
    </div>
  `;

  overlay.querySelector(".success-popup-message").textContent = message;

  document.body.appendChild(overlay);

  requestAnimationFrame(() => {
    overlay.classList.add("show");
  });

  overlay.querySelector(".success-popup-close").addEventListener("click", () => {
    overlay.classList.remove("show");
    setTimeout(() => overlay.remove(), 300);
  });
}
 // ENREGISTRER LES MODIFICATIONS DU SERVICE
$("editServiceForm").addEventListener("submit", async event => {
  event.preventDefault();

  const id = $("editServiceId").value;

  const updates = {
    title_fr: $("editTitleFr").value.trim(),
    title_en: $("editTitleEn").value.trim(),
    description_fr: $("editDescriptionFr").value.trim(),
    description_en: $("editDescriptionEn").value.trim()
  };

  $("editServiceStatus").textContent = "Enregistrement en cours...";

  try {
    const imageFile = $("editServiceImageFile").files?.[0];
    if (imageFile) {
      $("editServiceStatus").textContent = "Téléversement de la nouvelle photo...";
      updates.image_url = await uploadServiceImage(imageFile);
    }

    const { error } = await sb
      .from("services")
      .update(updates)
      .eq("id", id);

    if (error) throw error;
  } catch (error) {
    $("editServiceStatus").textContent = "Erreur : " + error.message;
    return;
  }

  $("editServicePanel").hidden = true;

  showSuccessPopup("Les informations du service ont été mises à jour avec succès.");

  await loadServices();
});

// ENREGISTRER LES MODIFICATIONS DU PROJET
$("editProjectForm").addEventListener("submit", async event => {
  event.preventDefault();

  const id = $("editProjectId").value;

  // CONSERVATION DE L'ANCIENNE PHOTO
  let imageUrl = $("editProjectImage").value.trim();

  // NOUVELLE PHOTO SELECTIONNEE
  const photoFile = $("editProjectImageFile").files[0];

  if (photoFile) {
    $("editProjectStatus").textContent = "Envoi de la nouvelle photo en cours...";

    const fileName = `projects/${Date.now()}-${photoFile.name.replace(/[^\w.-]/g, "_")}`;

    const { error: uploadError } = await sb.storage
      .from("imageProjet")
      .upload(fileName, photoFile);

    if (uploadError) {
      $("editProjectStatus").textContent = "Erreur photo : " + uploadError.message;
      return;
    }

    const { data: publicData } = sb.storage
      .from("imageProjet")
      .getPublicUrl(fileName);

    imageUrl = publicData.publicUrl;
  }

  const updates = {
    title: $("editProjectTitleFr").value.trim(),
    title_fr: $("editProjectTitleFr").value.trim(),
    title_en: $("editProjectTitleEn").value.trim(),
    description_fr: $("editProjectDescriptionFr").value.trim(),
    description_en: $("editProjectDescriptionEn").value.trim(),
    category_id: $("editProjectCategory").value || null,
    location: $("editProjectLocation").value.trim() || null,
    completed_at: $("editProjectCompletedAt").value || null,
    image_url: imageUrl
  };

  $("editProjectStatus").textContent = "Enregistrement en cours...";

  const { error } = await sb
    .from("projects")
    .update(updates)
    .eq("id", id);

  if (error) {
    $("editProjectStatus").textContent = "Erreur : " + error.message;
    return;
  }

  $("editProjectPanel").hidden = true;

  showSuccessPopup("Les informations du projet ont été mises à jour avec succès.");

  await loadProjects();
  await loadPublicProjects();
});

// ANNULER LA MODIFICATION DU PROJET
$("cancelProjectEdit").addEventListener("click", () => {
  $("editProjectPanel").hidden = true;
  $("editProjectForm").reset();
});

// ANNULER LA MODIFICATION D'UN MEMBRE

$("cancelTeamEdit").addEventListener("click", () => {
  $("editTeamPanel").hidden = true;
  $("editTeamForm").reset();
  $("editTeamStatus").textContent = "";
});

// ANNULER LA MODIFICATION
$("cancelEdit").addEventListener("click", () => {
  $("editServicePanel").hidden = true;
  $("editServiceForm").reset();
});
 sb?.auth.getSession().then(({data})=>{if(data.session)showDashboard(data.session.user);});


// ===== RACKRDC ACADEMY : GESTION DES FORMATIONS =====


// ===== RACKRDC ACADEMY : GESTION DES FORMATIONS =====


async function loadAcademyCourseAdmin() {
  const list = $("academyCourseList");
  const search = $("academyCourseSearch");
  const pagination = $("academyCoursePagination");
 const countDisplay = $("academyCourseCount");

  if (!list) return;

  list.textContent = "Chargement des formations...";

  const { data, error } = await sb
    .from("academy_courses")
    .select("*")
    .order("display_order", { ascending: true });

  if (error) {
    list.textContent = "Erreur : " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    list.textContent = "Aucune formation enregistrée.";
    if (pagination) pagination.innerHTML = "";
    return;
  }

  const safe = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);

  let currentPage = 1;
  const perPage = 1;

  function renderCourses() {
    const keyword = (search?.value || "").trim().toLowerCase();

    const filtered = data.filter(course =>
      String(course.title_fr || "").toLowerCase().includes(keyword) ||
      String(course.title_en || "").toLowerCase().includes(keyword)
    );

   if (countDisplay) {
  countDisplay.textContent =
    `${data.length} formation${data.length > 1 ? "s" : ""} enregistrée${data.length > 1 ? "s" : ""}`;
}

    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));

    if (currentPage > totalPages) currentPage = totalPages;

    if (filtered.length === 0) {
      list.innerHTML = "<p>Aucune formation trouvée.</p>";
      if (pagination) pagination.innerHTML = "";
      return;
    }

    const start = (currentPage - 1) * perPage;
    const courses = filtered.slice(start, start + perPage);

    list.innerHTML = courses.map(course => `
      <div class="admin-item">
        <h3>${safe(course.title_fr)}</h3>

        <p>Statut : ${safe(course.status)}</p>
        <p>Prix : ${safe(course.price)} ${safe(course.currency)}</p>
        <p>Publication : ${course.is_published ? "Publié" : "Non publié"}</p>

        <button type="button" class="btn"
          style="background:#1677ff;color:white;"
          onclick="editAcademyCourse(${course.id})">
          Modifier
        </button>

        <button type="button" class="btn"
          style="background:#16a34a;color:white;"
          onclick="toggleAcademyCoursePublication(${course.id}, ${!course.is_published})">
          ${course.is_published ? "Dépublier" : "Publier"}
        </button>

        <button type="button" class="btn"
          style="background:#ea8a16;color:white;"
          onclick="archiveAcademyCourse(${course.id})">
          Archiver
        </button>

        <button type="button" class="btn"
          style="background:#dc2626;color:white;"
          onclick="deleteAcademyCourse(${course.id})">
          Supprimer
        </button>
      </div>
    `).join("");

    if (pagination) {
      pagination.innerHTML = `
        <button type="button" class="btn"
          ${currentPage === 1 ? "disabled" : ""}
          data-page="${currentPage - 1}">
          Précédent
        </button>

        <span>Page ${currentPage} / ${totalPages}</span>

        <button type="button" class="btn"
          ${currentPage === totalPages ? "disabled" : ""}
          data-page="${currentPage + 1}">
          Suivant
        </button>
      `;

      pagination.querySelectorAll("button[data-page]").forEach(button => {
        button.addEventListener("click", () => {
          currentPage = Number(button.dataset.page);
          renderCourses();
        });
      });
    }
  }

  if (search) {
    search.oninput = () => {
      currentPage = 1;
      renderCourses();
    };
  }

  renderCourses();
}



// Charger les formations dans l'administration
loadAcademyCourseAdmin();



// ===== AJOUTER OU MODIFIER UNE FORMATION =====

$("academyCourseForm").addEventListener("submit", async event => {
  event.preventDefault();

  const status = $("courseFormStatus");
  const editId = $("courseEditId").value;
  const imageFile = $("courseImageFile").files[0];
  let imageUrl = $("courseImageUrl").value.trim();

  // Téléverser une nouvelle photo si nécessaire
  if (imageFile) {
    status.textContent = "Envoi de la photo en cours...";

    const fileName = `courses/${Date.now()}-${imageFile.name.replace(/[^\w.-]/g, "_")}`;

    const { error: uploadError } = await sb.storage
      .from("academy-courses")
      .upload(fileName, imageFile);

    if (uploadError) {
      status.textContent = "Erreur photo : " + uploadError.message;
      return;
    }

    const { data: publicData } = sb.storage
      .from("academy-courses")
      .getPublicUrl(fileName);

    imageUrl = publicData.publicUrl;
  }

  const payload = {
    title_fr: $("courseTitleFr").value.trim(),
    title_en: $("courseTitleEn").value.trim(),
    description_fr: $("courseDescriptionFr").value.trim(),
    description_en: $("courseDescriptionEn").value.trim(),
    category_fr: $("courseCategoryFr").value.trim(),
    category_en: $("courseCategoryEn").value.trim(),
    image_url: imageUrl,
    start_date: $("courseStartDate").value || null,
    end_date: $("courseEndDate").value || null,
    duration_fr: $("courseDurationFr").value.trim(),
    duration_en: $("courseDurationEn").value.trim(),
    level_fr: $("courseLevelFr").value.trim(),
    level_en: $("courseLevelEn").value.trim(),
    price: Number($("coursePrice").value) || 0,
    currency: $("courseCurrency").value,
    payment_terms_fr: $("coursePaymentTermsFr").value.trim(),
    payment_terms_en: $("coursePaymentTermsEn").value.trim(),
    total_seats: Number($("courseSeats").value) || null,
    display_order: Number($("courseOrder").value) || 0,
    status: $("courseStatus").value,
    is_published: $("coursePublished").checked
  };

  status.textContent = editId
    ? "Modification de la formation..."
    : "Enregistrement de la formation...";

  let result;

  if (editId) {
    result = await sb
      .from("academy_courses")
      .update(payload)
      .eq("id", editId);
  } else {
    result = await sb
      .from("academy_courses")
      .insert(payload);
  }

  if (result.error) {
    status.textContent = "Erreur : " + result.error.message;
    return;
  }

  status.textContent = editId
    ? "Formation modifiée avec succès !"
    : "Formation enregistrée avec succès !";

  $("academyCourseForm").reset();
  $("courseEditId").value = "";
  $("courseImageUrl").value = "";
  $("courseOrder").value = 0;
  $("courseSubmitBtn").textContent = "Enregistrer la formation";
  $("courseCancelEdit").style.display = "none";

  await loadAcademyCourseAdmin();
});


let academyRegistrationsPage = 1;
const ACADEMY_REGISTRATIONS_PER_PAGE = 3;


// ===== AFFICHER ET RECHERCHER LES INSCRIPTIONS =====

async function loadAcademyRegistrationsAdmin() {
 
  const list = $("academyRegistrationList");
  if (!list) return;

  list.textContent = "Chargement des inscriptions...";

  const { data, error } = await sb
    .from("academy_registrations")
    .select("*, academy_courses(title_fr)")
    .order("created_at", { ascending: false });

  if (error) {
    list.textContent = "Erreur : " + error.message;
    return;
  }

  const safe = value => String(value ?? "Non renseigné")
    .replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);

  const searchInput = $("academyRegistrationSearch");
  const term = (searchInput?.value || "").trim().toLowerCase();

 const filteredData = (data || []).filter(reg => {
  const searchable = [
  reg.full_name,
  reg.phone,
  reg.email,
  reg.transaction_reference,
  reg.mobile_money_operator,
  reg.bank_name,
  reg.bank_account_holder,
  reg.payment_method,
  reg.academy_courses?.title_fr,

  // Recherche par dates
  reg.created_at,
  reg.mobile_money_date,
  reg.bank_transfer_date
].join(" ").toLowerCase();

  return searchable.includes(term);
});

  const total = filteredData.length;

  if (total === 0) {
    list.innerHTML = term
      ? "Aucune inscription ne correspond à votre recherche."
      : "Aucune inscription pour le moment.";
    return;
  }

  const totalPages = Math.ceil(total / ACADEMY_REGISTRATIONS_PER_PAGE);

  academyRegistrationsPage = Math.min(
    Math.max(1, academyRegistrationsPage),
    totalPages
  );

  const start = (academyRegistrationsPage - 1) * ACADEMY_REGISTRATIONS_PER_PAGE;
  const pageData = filteredData.slice(
    start,
    start + ACADEMY_REGISTRATIONS_PER_PAGE
  );

  list.innerHTML = `
    <p><strong>${total}</strong> inscription(s) trouvée(s).</p>

    ${pageData.map(reg => `
      <div class="admin-item">
        <h3>${safe(reg.full_name)}</h3>
        <p>Formation : ${safe(reg.academy_courses?.title_fr)}</p>
        <p>Téléphone : ${safe(reg.phone)}</p>
        <p>Email : ${safe(reg.email)}</p>
       <p><strong>Moyen de paiement :</strong> ${safe(reg.payment_method)}</p>

${reg.payment_method === "mobile_money" ? `
  <p><strong>Opérateur :</strong> ${safe(reg.mobile_money_operator)}</p>
  <p><strong>Référence :</strong> ${safe(reg.transaction_reference)}</p>
  <p><strong>Date de transaction :</strong> ${safe(reg.mobile_money_date)}</p>
` : ""}

${reg.payment_method === "bank_transfer" ? `
  <p><strong>Banque :</strong> ${safe(reg.bank_name)}</p>
  <p><strong>Titulaire du compte :</strong> ${safe(reg.bank_account_holder)}</p>
  <p><strong>Référence du virement :</strong> ${safe(reg.transaction_reference)}</p>
  <p><strong>Date du virement :</strong> ${safe(reg.bank_transfer_date)}</p>
` : ""}

${reg.payment_method === "agency" ? `
  <p><strong>Mode :</strong> Paiement en agence</p>
` : ""}

<p><strong>Montant à payer :</strong> ${safe(reg.amount_due)}</p>

        <label>Montant payé</label>
        <input type="number" min="0" step="0.01"
          id="paid-${reg.id}" value="${Number(reg.amount_paid || 0)}">

        <label>Statut du paiement</label>
        <select id="payment-${reg.id}">
          <option value="pending" ${reg.payment_status === "pending" ? "selected" : ""}>En attente</option>
          <option value="partial" ${reg.payment_status === "partial" ? "selected" : ""}>Partiel</option>
          <option value="paid" ${reg.payment_status === "paid" ? "selected" : ""}>Payé</option>
          <option value="rejected" ${reg.payment_status === "rejected" ? "selected" : ""}>Rejeté</option>
        </select>

        <label>Statut de l'inscription</label>
        <select id="registration-${reg.id}">
          <option value="pending" ${reg.registration_status === "pending" ? "selected" : ""}>En attente</option>
          <option value="accepted" ${reg.registration_status === "accepted" ? "selected" : ""}>Acceptée</option>
          <option value="rejected" ${reg.registration_status === "rejected" ? "selected" : ""}>Refusée</option>
        </select>

       <div class="registration-actions">
  <button type="button" class="btn registration-save"
    onclick="updateAcademyRegistration(${reg.id})">
    Enregistrer les modifications
  </button>

  <button type="button" class="btn registration-delete"
    onclick="deleteAcademyRegistration(${reg.id})">
    Supprimer l'inscription
  </button>
</div>
        
      </div>
    `).join("")}

    <div style="display:flex; align-items:center; justify-content:center; gap:15px; margin-top:20px;">
      <button type="button" class="btn"
        onclick="changeAcademyRegistrationsPage(-1)"
        ${academyRegistrationsPage === 1 ? "disabled" : ""}>
        Précédent
      </button>

      <span>Page ${academyRegistrationsPage} / ${totalPages}</span>

      <button type="button" class="btn"
        onclick="changeAcademyRegistrationsPage(1)"
        ${academyRegistrationsPage === totalPages ? "disabled" : ""}>
        Suivant
      </button>
    </div>
  `;
}

// ===== RECHERCHER UNE INSCRIPTION =====

const academySearchInput = $("academyRegistrationSearch");

if (academySearchInput) {
  academySearchInput.addEventListener("input", () => {
    academyRegistrationsPage = 1;
    loadAcademyRegistrationsAdmin();
  });
}

// ===== NAVIGATION ENTRE LES PAGES =====

window.changeAcademyRegistrationsPage = function(direction) {
  academyRegistrationsPage += direction;
  loadAcademyRegistrationsAdmin();
};


 
// ===== MODIFIER UNE INSCRIPTION RACKRDC ACADEMY =====

window.updateAcademyRegistration = async function(id) {
  const amountPaid = Number($(`paid-${id}`).value);
  const paymentStatus = $(`payment-${id}`).value;
  const registrationStatus = $(`registration-${id}`).value;

  if (!Number.isFinite(amountPaid) || amountPaid < 0) {
    alert("Veuillez saisir un montant payé valide.");
    return;
  }

  const { error } = await sb
    .from("academy_registrations")
    .update({
      amount_paid: amountPaid,
      payment_status: paymentStatus,
      registration_status: registrationStatus
    })
    .eq("id", id);

  if (error) {
    alert("Erreur lors de la modification : " + error.message);
    console.error(error);
    return;
  }

  alert("Inscription mise à jour avec succès !");
  await loadAcademyRegistrationsAdmin();
};


// ===== SUPPRIMER UNE INSCRIPTION RACKRDC ACADEMY =====

window.deleteAcademyRegistration = async function(id) {
  const confirmation = confirm(
    "Voulez-vous vraiment supprimer définitivement cette inscription ? Cette action est irréversible."
  );

  if (!confirmation) return;

  const { error } = await sb
    .from("academy_registrations")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Erreur lors de la suppression : " + error.message);
    console.error(error);
    return;
  }

  alert("Inscription supprimée avec succès !");
  await loadAcademyRegistrationsAdmin();
};

 

// ===== MODIFIER UNE FORMATION =====

window.editAcademyCourse = async function(id) {
  const { data: course, error } = await sb
    .from("academy_courses")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !course) {
    alert("Impossible de charger cette formation.");
    return;
  }

  $("courseEditId").value = course.id;
  $("courseTitleFr").value = course.title_fr || "";
  $("courseTitleEn").value = course.title_en || "";
  $("courseDescriptionFr").value = course.description_fr || "";
  $("courseDescriptionEn").value = course.description_en || "";
  $("courseCategoryFr").value = course.category_fr || "";
  $("courseCategoryEn").value = course.category_en || "";
  $("courseImageUrl").value = course.image_url || "";
  $("courseImageFile").value = "";
  $("courseStartDate").value = course.start_date || "";
  $("courseEndDate").value = course.end_date || "";
  $("courseDurationFr").value = course.duration_fr || "";
  $("courseDurationEn").value = course.duration_en || "";
  $("courseLevelFr").value = course.level_fr || "";
  $("courseLevelEn").value = course.level_en || "";
  $("coursePrice").value = course.price ?? 0;
  $("courseCurrency").value = course.currency || "USD";
  $("coursePaymentTermsFr").value = course.payment_terms_fr || "";
  $("coursePaymentTermsEn").value = course.payment_terms_en || "";
  $("courseSeats").value = course.total_seats ?? "";
  $("courseOrder").value = course.display_order ?? 0;
  $("courseStatus").value = course.status || "upcoming";
  $("coursePublished").checked = course.is_published;

  $("courseSubmitBtn").textContent = "Enregistrer les modifications";
  $("courseCancelEdit").style.display = "inline-block";
  $("courseFormStatus").textContent = "Modification de : " + course.title_fr;

  $("academyCourseForm").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
};


// ===== ANNULER LA MODIFICATION =====

$("courseCancelEdit").addEventListener("click", () => {
  $("academyCourseForm").reset();
  $("courseEditId").value = "";
  $("courseImageUrl").value = "";
  $("courseOrder").value = 0;
  $("courseSubmitBtn").textContent = "Enregistrer la formation";
  $("courseCancelEdit").style.display = "none";
  $("courseFormStatus").textContent = "";
});


// ===== PUBLIER OU DÉPUBLIER UNE FORMATION =====

window.toggleAcademyCoursePublication = async function(id, publish) {
  const action = publish ? "publier" : "dépublier";

  if (!confirm(`Voulez-vous vraiment ${action} cette formation ?`)) {
    return;
  }

  const { error } = await sb
    .from("academy_courses")
    .update({ is_published: publish })
    .eq("id", id);

  if (error) {
    alert("Erreur : " + error.message);
    return;
  }

  alert(publish ? "Formation publiée !" : "Formation dépubliée !");
  await loadAcademyCourseAdmin();
};


// ===== ARCHIVER UNE FORMATION =====

window.archiveAcademyCourse = async function(id) {
  if (!confirm("Voulez-vous archiver cette formation ?")) {
    return;
  }

  const { error } = await sb
    .from("academy_courses")
    .update({ status: "completed" })
    .eq("id", id);

  if (error) {
    alert("Erreur : " + error.message);
    return;
  }

  alert("Formation archivée avec succès !");
  await loadAcademyCourseAdmin();
};


// ===== SUPPRIMER UNE FORMATION =====

window.deleteAcademyCourse = async function(id) {
  if (!confirm("Attention : supprimer définitivement cette formation ?")) {
    return;
  }

  const { error } = await sb
    .from("academy_courses")
    .delete()
    .eq("id", id);

  if (error) {
    alert(
      "Suppression impossible : " + error.message +
      "\n\nSi cette formation possède des inscriptions, archivez-la plutôt."
    );
    return;
  }

  alert("Formation supprimée avec succès !");
  await loadAcademyCourseAdmin();
};

 
})();
