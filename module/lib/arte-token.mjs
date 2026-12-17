/*
 * Token e ritratto che non coincidono mai: l'attore nasce col ritratto giusto e il token
 * al segnaposto, e qualcuno deve accorgersene a mano ogni volta.
 *
 * Qui c'e' solo la decisione, niente scritture e niente globali di Foundry: riceve la forma
 * minima di un attore ({ img, type, prototypeToken }) e dice se il token va allineato e perche'
 * no, quando no. Il "perche' no" non e' cosmetico — e' quello che rende diagnosticabile
 * un'automazione che gira da sola su ogni attore.
 */

export const MODULE_ID = "arte-token";

/**
 * Ritratti che non devono mai finire su un token. Il drago e' il caso che brucia:
 * in daggerheart 2.8.2 tutti e 264 gli avversari del compendio hanno `img` = dragon-head,
 * quindi una sincronizzazione cieca ripianta il segnaposto sopra l'arte buona, in silenzio.
 */
export const SEGNAPOSTO = Object.freeze([
  "icons/svg/mystery-man.svg",   // CONST.DEFAULT_TOKEN
  "icons/svg/cowled.svg",
  "systems/daggerheart/assets/icons/documents/actors/dragon-head.svg"
]);

/** Le icone di serie di Foundry: nessun sistema le usa come arte vera, tutti come default. */
export const CARTELLA_ICONE = "icons/svg/";

/**
 * Le regole in un posto solo. I default sono quelli storici (i dati di chi ha scritto il modulo);
 * il modulo li rende modificabili dalle impostazioni, cosi' un altro mondo o un altro sistema
 * aggiunge i propri segnaposto senza toccare il codice.
 */
export const REGOLE_DEFAULT = Object.freeze({
  segnaposto: Object.freeze([...SEGNAPOSTO]),
  prefissi: Object.freeze([CARTELLA_ICONE]),
  cartellaMiniature: "/thumbs/"
});

/**
 * Lo stesso file puo' arrivare scritto in due modi: con gli spazi (`Token NPC/...`) o codificato
 * (`Token%20NPC/...`). I token pescati da un wildcard escono codificati dal FilePicker, i ritratti
 * scelti a mano no. Un confronto fra stringhe li dava diversi e il token in scena veniva lasciato
 * li' "perche' ha un'arte sua" (Ravenloft, 17/12/2026: 30 token su 78). Si confronta sempre questo.
 */
export function percorso(src) {
  const s = String(src ?? "");
  try { return decodeURI(s); } catch { return s; }
}

export function stessoFile(a, b) {
  return percorso(a) === percorso(b);
}

/**
 * I default del sistema (dnd5e 6: `systems/dnd5e/icons/svg/actors/npc.svg`, uno per tipo) non stanno
 * sotto `icons/svg/` e non si possono elencare a mano per tutti i sistemi: il modulo li chiede a
 * Foundry all'avvio e li aggiunge qui. Restano fuori dalle impostazioni, che sono di chi le scrive.
 */
export function conRegoleDelSistema(regole, defaultDelSistema = []) {
  const r = normalizzaRegole(regole);
  const segnaposto = [...r.segnaposto];
  for (const img of defaultDelSistema) if (img && !segnaposto.includes(img)) segnaposto.push(img);
  return { ...r, segnaposto };
}

/** "una voce per riga" -> array pulito. Serve alle impostazioni, che sono testo. */
export function parseElenco(testo) {
  return String(testo ?? "").split(/\r?\n/).map(r => r.trim()).filter(Boolean);
}

/** Completa con i default cio' che manca: chi chiama non deve conoscere tutti i campi. */
export function normalizzaRegole(regole = {}) {
  return {
    segnaposto: regole.segnaposto ?? [...REGOLE_DEFAULT.segnaposto],
    prefissi: regole.prefissi ?? [...REGOLE_DEFAULT.prefissi],
    cartellaMiniature: regole.cartellaMiniature ?? REGOLE_DEFAULT.cartellaMiniature
  };
}

/**
 * Un ritratto vuoto o segnaposto non e' arte: non va propagato, e un token che ce l'ha
 * e' un token che nessuno ha ancora scelto.
 *
 * Il prefisso `icons/svg/` conta oltre alla lista esatta perche' il caso normale e' proprio
 * quello: un attore non si crea con la sua arte gia' addosso — nasce col default e il
 * ritratto glielo metti dopo. Quale sia quel default dipende dal sistema, e non possiamo
 * elencarli tutti; sono tutti li' sotto.
 */
export function isSegnaposto(img, regole = REGOLE_DEFAULT) {
  if (!img) return true;
  const r = normalizzaRegole(regole);
  const p = percorso(img);
  return r.segnaposto.some(s => percorso(s) === p) || r.prefissi.some(x => x && p.startsWith(percorso(x)));
}

/**
 * dnd5e usa `tokens/thumbs/<x>.webp` come ritratto e `tokens/<x>.webp` come token:
 * stessa arte, due risoluzioni. Sul Bone Devil sono 137 KB contro 698 KB — allinearli
 * significa mettere la miniatura sul token, cioe' peggiorare quello che c'e'.
 */
export function isMiniatura(img, src, regole = REGOLE_DEFAULT) {
  const cartella = normalizzaRegole(regole).cartellaMiniature;
  const i = percorso(img);
  return Boolean(cartella) && i.includes(cartella) && stessoFile(i.replace(cartella, "/"), src);
}

/**
 * I motivi con cui un attore viene lasciato com'e' nell'allineamento in blocco. Il testo e' per chi
 * legge il codice e i test; l'interfaccia li traduce per codice (vedi lang/ e apps/allinea.mjs).
 */
export const MOTIVI = Object.freeze({
  segnaposto: "il ritratto e' vuoto o segnaposto",
  nonPng: "non e' un PNG",
  wildcard: "token wildcard",
  allineati: "gia' allineati",
  miniatura: "il ritratto e' la miniatura dello stesso token",
  tokenScelto: "il token ha gia' arte sua"
});

const salta = motivo => ({ sync: false, motivo });

/**
 * Wildcard = l'opzione accesa E un percorso con un glob. L'opzione da sola non basta: resta accesa
 * quando al posto di `Worg*.png` si mette un file singolo, e allora il token non pesca piu' niente
 * a caso. Contarlo come wildcard bloccava per sempre quell'attore (Ravenloft, 17/12/2026: 8 su 23).
 */
export function isWildcard(token) {
  return Boolean(token?.randomImg) && haGlob(token?.texture?.src);
}

/** Un percorso col glob non e' un file: non si mette mai su un token piazzato. */
export function haGlob(src) {
  return /[*?[\]{}]/.test(String(src ?? ""));
}

/** Un token pescato dal wildcard `Reborn*.png` ha un file che combacia: seguiva il prototipo. */
export function combaciaGlob(glob, src) {
  if (!haGlob(glob) || !src) return false;
  const re = percorso(glob).split("*").map(p => p.replace(/[.+^${}()|[\]\\?]/g, "\\$&")).join("[^/]*");
  return new RegExp(`^${re}$`).test(percorso(src));
}

/** Il changeset da scrivere. Un posto solo per il nome dei campi. */
export const CAMPO_TOKEN = "prototypeToken.texture.src";
export const CAMPO_ANELLO = "prototypeToken.ring.subject.texture";

/** `esito` e' quello di decideTokenArt*: se porta `anello`, va scritto anche il soggetto dell'anello. */
export function tokenArtUpdate(src, esito = {}) {
  const changes = { [CAMPO_TOKEN]: src };
  if (esito.anello) changes[CAMPO_ANELLO] = src;
  return changes;
}

/** Legge il token dal payload di un update, che puo' arrivare piatto o annidato. */
export function tokenSrcNelPayload(changes) {
  if (!changes) return undefined;
  if (CAMPO_TOKEN in changes) return changes[CAMPO_TOKEN];
  return changes?.prototypeToken?.texture?.src;
}

/** Idem per il soggetto dell'anello dinamico. */
export function anelloNelPayload(changes) {
  if (!changes) return undefined;
  if (CAMPO_ANELLO in changes) return changes[CAMPO_ANELLO];
  return changes?.prototypeToken?.ring?.subject?.texture;
}

/**
 * Con l'anello dinamico acceso, `ring.subject.texture` SOVRASCRIVE l'arte del token: se e' valorizzato,
 * cambiare solo `texture.src` non si vedrebbe. Il soggetto va dietro al ritratto con la stessa regola
 * del token — segue solo se stava gia' seguendo (segnaposto, o uguale al vecchio ritratto).
 * Vuoto = l'anello usa `texture.src`, non c'e' niente da fare.
 */
function anelloDaSeguire(token, imgVecchia, regole) {
  const soggetto = token?.ring?.subject?.texture;
  if (!token?.ring?.enabled || !soggetto) return false;
  return isSegnaposto(soggetto, regole) || stessoFile(soggetto, imgVecchia);
}

/**
 * Alla CREAZIONE dell'attore.
 *
 * @param actor  forma minima: { img, type, prototypeToken: { randomImg, texture: { src } } }
 * @param opts.onlyNpc          true = non toccare i PG
 * @param opts.soloSeSegnaposto true = riempi solo i token vuoti o al segnaposto, non sovrascrivere
 *                              mai arte vera. Un import che porta con se' il suo token e' una
 *                              decisione di chi importa, non un errore da correggere.
 * @returns {{ sync: true, src: string } | { sync: false, motivo: string }}
 */
export function decideTokenArt(actor, { onlyNpc = false, soloSeSegnaposto = false, regole = REGOLE_DEFAULT, imgVecchia } = {}) {
  const img = actor?.img ?? "";
  const token = actor?.prototypeToken ?? {};
  const src = token?.texture?.src ?? "";

  if (isSegnaposto(img, regole)) return salta(MOTIVI.segnaposto);
  /* PG = "character": e' il nome in dnd5e come in Daggerheart. Il contrario non vale — i nemici
     sono "npc" in dnd5e ma "adversary" in Daggerheart — e controllare "npc" lasciava fuori tutti
     gli avversari di Daggerheart proprio con l'opzione pensata per loro. */
  if (onlyNpc && actor?.type === "character") return salta(MOTIVI.nonPng);
  if (isWildcard(token)) return salta(MOTIVI.wildcard);
  if (stessoFile(src, img)) return salta(MOTIVI.allineati);
  if (isMiniatura(img, src, regole)) return salta(MOTIVI.miniatura);
  if (soloSeSegnaposto && !isSegnaposto(src, regole)) return salta(MOTIVI.tokenScelto);

  const esito = { sync: true, src: img };
  // Alla nascita non c'e' un "ritratto vecchio": il soggetto segue solo se e' un segnaposto.
  if (anelloDaSeguire(token, imgVecchia, regole)) esito.anello = true;
  return esito;
}

/**
 * Alla MODIFICA del ritratto di un attore che esiste gia'.
 *
 * La regola e' "segui solo se stavi gia' seguendo": il token va dietro al ritratto nuovo
 * soltanto se prima era uguale al ritratto vecchio, oppure era un segnaposto. Un token
 * differenziato di proposito (Willow: ritratto gildan, token Elf_Feral_Warlock) non e' un
 * disallineamento da riparare — e' una scelta, e un'automazione non la ribalta.
 *
 * @param actor    l'attore com'e' ADESSO (prima dell'update)
 * @param changes  il payload dell'update
 */
export function decideTokenArtUpdate(actor, changes, { onlyNpc = false, regole = REGOLE_DEFAULT } = {}) {
  const imgNuova = changes?.img;
  if (imgNuova === undefined) return salta("l'update non tocca il ritratto");
  if (tokenSrcNelPayload(changes) !== undefined) return salta("l'update imposta gia' il token per conto suo");
  if (anelloNelPayload(changes) !== undefined) return salta("l'update imposta gia' il soggetto dell'anello per conto suo");

  const imgVecchia = actor?.img ?? "";
  const src = actor?.prototypeToken?.texture?.src ?? "";
  const seguiva = isSegnaposto(src, regole) || stessoFile(src, imgVecchia);
  if (!seguiva) return salta("il token non seguiva il ritratto: e' una scelta, non la tocchiamo");

  return decideTokenArt(
    { ...actor, img: imgNuova, prototypeToken: actor?.prototypeToken },
    { onlyNpc, regole, imgVecchia }
  );
}

/**
 * Per gli attori che ESISTONO GIA': niente changeset, solo un piano leggibile — cosa si allinea,
 * cosa no e perche'. Non c'e' un "ritratto vecchio" da confrontare, quindi vale la regola della
 * nascita: si riempiono solo i token vuoti o al segnaposto, mai arte vera.
 *
 * @param attori  forma minima { id, name, img, type, prototypeToken }
 * @returns {{ daAllineare: {id,name,src,anello?}[], saltati: {id,name,motivo}[], riepilogo: Record<string,number> }}
 */
export function pianoAllineamento(attori, { onlyNpc = false, regole = REGOLE_DEFAULT } = {}) {
  const daAllineare = [];
  const saltati = [];
  const riepilogo = {};
  for (const a of attori ?? []) {
    if (!a) continue;
    const esito = decideTokenArt(a, { onlyNpc, regole, soloSeSegnaposto: true });
    const voce = { id: a.id, name: a.name };
    if (esito.sync) {
      daAllineare.push({ ...voce, src: esito.src, ...(esito.anello ? { anello: true } : {}) });
    } else {
      saltati.push({ ...voce, motivo: esito.motivo });
      riepilogo[esito.motivo] = (riepilogo[esito.motivo] ?? 0) + 1;
    }
  }
  return { daAllineare, saltati, riepilogo };
}

/**
 * I token GIA' PIAZZATI in scena. Il prototipo vale solo per i token trascinati dopo: ognuno di
 * quelli sulla mappa porta la sua copia di `texture.src`, collegato o no, e senza questo passo
 * cambiare il ritratto non cambiava niente di quello che si vede.
 *
 * Stessa regola di sempre, "segui solo se stavi gia' seguendo": un token segue se aveva il
 * ritratto vecchio, l'arte del prototipo vecchio (che a sua volta seguiva, altrimenti non si
 * arriva qui) o un segnaposto. Un token a cui hai dato un'arte sua resta com'e'.
 *
 * @param token  forma minima { texture: { src }, ring: { enabled, subject: { texture } } }
 * @param p.imgVecchia  il ritratto prima dell'update
 * @param p.srcVecchio  l'arte del prototipo prima dell'update (null per un token non collegato
 *                      modificato dalla sua scheda: li' il prototipo non c'entra)
 * @param p.imgNuova    il ritratto nuovo
 * @param p.origine     per un token non collegato: l'arte dell'attore del mondo da cui viene
 *                      (ritratto e token prototipo). Un token che la mostra sta seguendo
 *                      l'originale, non ha un'arte scelta per lui — anche se il ritratto della
 *                      sua copia era gia' stato cambiato prima (il caso del Courtier, 24/9/2026:
 *                      secondo cambio di ritratto, token rimasto all'arte del mondo e saltato).
 * @returns {object|null} il changeset del token, o null se non va toccato
 */
export function tokenInScenaDaAllineare(token, { imgVecchia, srcVecchio = null, imgNuova, origine = [], regole = REGOLE_DEFAULT } = {}) {
  if (isSegnaposto(imgNuova, regole) || haGlob(imgNuova)) return null;
  const vecchi = [imgVecchia, srcVecchio, ...origine].filter(Boolean);
  const seguiva = new Set(vecchi.map(percorso));
  const glob = vecchi.filter(haGlob);
  const segue = src => isSegnaposto(src, regole) || seguiva.has(percorso(src)) || glob.some(g => combaciaGlob(g, src));

  const changes = {};
  const src = token?.texture?.src ?? "";
  if (!stessoFile(src, imgNuova) && segue(src)) changes["texture.src"] = imgNuova;

  const soggetto = token?.ring?.subject?.texture;
  if (token?.ring?.enabled && soggetto && !stessoFile(soggetto, imgNuova) && segue(soggetto)) changes["ring.subject.texture"] = imgNuova;

  return Object.keys(changes).length ? changes : null;
}
