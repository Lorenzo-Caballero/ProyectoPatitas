import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Patitas Wizard (mobile-first, steps como la imagen)
 * - Paso 1: Nombre mascota (required)
 * - Paso 2: Color remera (required)
 * - Paso 3: Estilo (required)
 * - Paso 4: Subir foto (required)
 * - Paso 5: Generando (POST + polling GET)
 * - Paso 6: Elegir diseño favorito (required)
 * - Paso 7: Talle y corte (required) + CTA comprar
 *
 * Integra tu mismo backend:
 *  POST multipart/form-data: image + styleRef (+ opcionales)
 *  GET  ?jobId=xxxx
 *
 * Uso:
 * <PatitasWizard endpoint="https://gestoradmin.store/patitas.php?recurso=patitas" />
 */

export default function PatitasWizard({
  endpoint = "https://gestoradmin.store/patitas.php?recurso=patitas",
  brandName = "Patitas",
  styleThumbs = {
    cartoon: "/style_thumbs/cartoon.jpeg",
    watercolor: "/style_thumbs/watercolor.jpeg",
    realistic: "/style_thumbs/realistic.jpeg",
    minimal_line: "/style_thumbs/minimal_line.jpeg",
    vogue: "/style_thumbs/vogue.jpeg", // si querés mantener tu estilo vogue
    urban_bw: "/style_thumbs/urban_bw.jpeg",
    retro: "/style_thumbs/retro.jpeg",
  },
  // Hook para que conectes MercadoPago / checkout luego
  onCheckout = (payload) => {
    // eslint-disable-next-line no-console
    console.log("Checkout payload:", payload);
    alert("Checkout listo (placeholder). Mirá console.log para ver el payload.");
  },
}) {
  const fileInputRef = useRef(null);

  // Wizard
  const TOTAL_STEPS = 7;
  const [step, setStep] = useState(1);

  // Form data
  const [petName, setPetName] = useState("");
  const [shirtColor, setShirtColor] = useState("black"); // black | white | gray | beige
  const [styleRef, setStyleRef] = useState("cartoon"); // cartoon | watercolor | realistic | minimal_line | etc
  const [cut, setCut] = useState("regular"); // regular | oversize
  const [size, setSize] = useState("M"); // S M L XL XXL

  // Image upload
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  // Generation
  const [jobId, setJobId] = useState(null);
  const [phase, setPhase] = useState("idle"); // idle | uploading | polling | done | error
  const [statusText, setStatusText] = useState("");
  const [errorText, setErrorText] = useState("");
  const [images, setImages] = useState([]);
  const [pollCount, setPollCount] = useState(0);

  // Select result
  const [selectedIndex, setSelectedIndex] = useState(null);

  // Lightbox (opcional, suma mucho)
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const disabled = phase === "uploading" || phase === "polling";

  const styles = useMemo(() => {
    const base = [
      { id: "cartoon", title: "Cartoon", desc: "Colorido, simpático", thumb: styleThumbs.cartoon },
      { id: "watercolor", title: "Acuarela", desc: "Artístico, suave", thumb: styleThumbs.watercolor },
      { id: "realistic", title: "Realista", desc: "Fiel a la foto", thumb: styleThumbs.realistic },
      { id: "minimal_line", title: "Minimal Line", desc: "Línea simple", thumb: styleThumbs.minimal_line },
    ];

    // Si también querés mostrar tus estilos previos:
    const extras = [];
    if (styleThumbs.vogue) extras.push({ id: "vogue", title: "Vogue", desc: "Editorial / lujo", thumb: styleThumbs.vogue });
    if (styleThumbs.urban_bw) extras.push({ id: "urban_bw", title: "Granulado", desc: "B&N / contraste", thumb: styleThumbs.urban_bw });
    if (styleThumbs.retro) extras.push({ id: "retro", title: "Retro", desc: "Vintage cálido", thumb: styleThumbs.retro });

    return [...base, ...extras];
  }, [styleThumbs]);

  const canNext = useMemo(() => {
    if (step === 1) return petName.trim().length >= 2;
    if (step === 2) return !!shirtColor;
    if (step === 3) return !!styleRef;
    if (step === 4) return !!file;
    if (step === 5) return false; // se mueve solo cuando termina
    if (step === 6) return selectedIndex !== null;
    if (step === 7) return !!cut && !!size;
    return false;
  }, [step, petName, shirtColor, styleRef, file, selectedIndex, cut, size]);

  // Helpers UI labels
  const shirtLabel = (c) => ({ black: "Negra", white: "Blanca", gray: "Gris", beige: "Beige" }[c] || c);
  const cutLabel = (c) => ({ regular: "Regular", oversize: "Oversize" }[c] || c);

  // URL builder (igual a tu patrón)
  const buildUrl = (extraParams = {}) => {
    const url = new URL(endpoint);
    Object.entries(extraParams).forEach(([k, v]) => url.searchParams.set(k, String(v)));
    return url.toString();
  };

  // File pick
  const onPickFile = (pickedFile) => {
    setErrorText("");
    setImages([]);
    setJobId(null);
    setPollCount(0);
    setSelectedIndex(null);
    setPhase("idle");
    setStatusText("");

    if (!pickedFile) {
      setFile(null);
      setPreviewUrl("");
      return;
    }

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(pickedFile.type)) {
      setFile(null);
      setPreviewUrl("");
      setErrorText("Formato no soportado. Usá JPG, PNG o WebP.");
      return;
    }

    const maxMB = 8;
    const sizeMB = pickedFile.size / (1024 * 1024);
    if (sizeMB > maxMB) {
      setFile(null);
      setPreviewUrl("");
      setErrorText(`La imagen es muy pesada (${sizeMB.toFixed(1)} MB). Máximo ${maxMB} MB.`);
      return;
    }

    setFile(pickedFile);
    setPreviewUrl(URL.createObjectURL(pickedFile));
  };

  const clearAll = () => {
    setStep(1);
    setPetName("");
    setShirtColor("black");
    setStyleRef("cartoon");
    setCut("regular");
    setSize("M");

    setFile(null);
    setPreviewUrl("");

    setJobId(null);
    setPhase("idle");
    setStatusText("");
    setErrorText("");
    setImages([]);
    setPollCount(0);
    setSelectedIndex(null);

    setLightboxOpen(false);
    setLightboxIndex(0);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Start generation: POST, then go Step 5 and poll
  const startGeneration = async () => {
    if (!file || disabled) return;

    setPhase("uploading");
    setStatusText("Subiendo imagen…");
    setErrorText("");
    setImages([]);
    setJobId(null);
    setSelectedIndex(null);

    // Siempre saltamos a Paso 5 para que el usuario vea el “Creando…”
    setStep(5);

    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("styleRef", styleRef);

      // Opcionales (si querés usarlos en backend)
      formData.append("petName", petName.trim());
      formData.append("shirtColor", shirtColor);
      formData.append("cut", cut);
      formData.append("size", size);

      const res = await fetch(buildUrl(), { method: "POST", body: formData });

      if (!res.ok) {
        let msg = `Error HTTP ${res.status}`;
        try {
          const e = await res.json();
          if (e?.message) msg = e.message;
        } catch {}
        throw new Error(msg);
      }

      const data = await res.json();
      const newJobId = data?.jobId || null;
      if (!newJobId) throw new Error("El endpoint no devolvió jobId.");

      setJobId(newJobId);
      setPhase("polling");
      setStatusText("Creando tus diseños…");
      pollForResults(newJobId);
    } catch (err) {
      setPhase("error");
      setErrorText(err?.message || "No pude iniciar la generación. Revisá tu endpoint PHP.");
      setStatusText("");
    }
  };

  const pollForResults = async (id) => {
    const intervalMs = 1800;
    const maxTries = 70;

    let tries = 0;

    const tick = async () => {
      tries += 1;
      setPollCount(tries);

      try {
        const res = await fetch(buildUrl({ jobId: id }), { method: "GET" });
        if (!res.ok) throw new Error(`Error HTTP ${res.status}`);

        const data = await res.json();
        const status = data?.status;

        if (status === "done") {
          const imgs = Array.isArray(data?.images) ? data.images : [];
          if (imgs.length < 1) throw new Error("Status done pero no llegaron imágenes.");

          const top3 = imgs.slice(0, 3);
          setImages(top3);
          setPhase("done");
          setStatusText("¡Listo! Elegí tu diseño favorito.");

          setSelectedIndex(0); // auto
          setStep(6); // avanza al paso de elección
          return;
        }

        if (status === "error") {
          setPhase("error");
          setErrorText(data?.message || "Error generando imágenes.");
          setStatusText("");
          return;
        }

        setStatusText(data?.message || `Creando… (${tries}/${maxTries})`);

        if (tries >= maxTries) {
          setPhase("error");
          setErrorText("Se agotó el tiempo de espera. Probá de nuevo o revisá el backend.");
          setStatusText("");
          return;
        }

        setTimeout(tick, intervalMs);
      } catch (err) {
        if (tries >= maxTries) {
          setPhase("error");
          setErrorText("No pude obtener el resultado del servidor.");
          setStatusText("");
          return;
        }
        setTimeout(tick, intervalMs);
      }
    };

    tick();
  };

  // Lightbox helpers
  const openLightbox = (idx) => {
    setLightboxIndex(idx);
    setLightboxOpen(true);
  };
  const closeLightbox = () => setLightboxOpen(false);
  const nextImage = () => images.length && setLightboxIndex((p) => (p + 1) % images.length);
  const prevImage = () => images.length && setLightboxIndex((p) => (p - 1 + images.length) % images.length);

  // Keyboard for lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") nextImage();
      if (e.key === "ArrowLeft") prevImage();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightboxOpen, images.length]);

  // Next/Prev
  const goNext = () => {
    if (!canNext) return;

    // Paso 4 => al tocar “Generar diseños” disparás generación (no solo next)
    if (step === 4) {
      startGeneration();
      return;
    }

    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  };

  const goPrev = () => {
    if (disabled) return;
    setStep((s) => Math.max(1, s - 1));
  };

  // Checkout payload
  const checkout = () => {
    if (selectedIndex === null || !images[selectedIndex]) return;

    const payload = {
      petName: petName.trim(),
      shirtColor,
      styleRef,
      cut,
      size,
      jobId,
      selectedIndex,
      selectedImage: images[selectedIndex],
      // si querés: meta extra
      createdAt: new Date().toISOString(),
    };

    onCheckout(payload);
  };

  // UI shell (phone mock)
  return (
    <div className="min-h-screen bg-[#f6f1e6] flex items-center justify-center p-6">
      <div className="w-full max-w-5xl flex flex-col items-center gap-6">
        {/* Header */}
        <div className="w-full flex items-center justify-between max-w-md">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-2xl bg-white ring-1 ring-black/10 flex items-center justify-center">
              <span className="text-lg">🐶</span>
            </div>
            <div>
              <div className="text-sm font-semibold text-[#2b2b2b]">{brandName}</div>
              <div className="text-xs text-[#6f6a60]">Camisetas personalizadas con tu mascota</div>
            </div>
          </div>

          <button
            type="button"
            onClick={clearAll}
            className="text-xs font-semibold px-3 py-2 rounded-xl bg-white ring-1 ring-black/10 hover:bg-black/5"
            disabled={disabled}
            title={disabled ? "Esperá a que termine la generación" : "Reiniciar"}
          >
            Reiniciar
          </button>
        </div>

        {/* Phone */}
        <div className="w-full flex justify-center">
          <div className="relative w-[340px] sm:w-[360px]">
            {/* phone bezel */}
            <div className="rounded-[36px] bg-[#fdf8ee] ring-1 ring-black/10 shadow-[0_20px_60px_rgba(0,0,0,0.15)] overflow-hidden">
              {/* top bar */}
              <div className="px-4 pt-3 pb-2 flex items-center justify-between">
                <div className="text-[11px] text-[#857f74] font-semibold">
                  Paso {step} de {TOTAL_STEPS}
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-xl bg-white ring-1 ring-black/10 flex items-center justify-center">
                    <span className="text-sm">🐾</span>
                  </div>
                </div>
              </div>

              {/* content */}
              <div className="px-4 pb-4">
                <ProgressBar step={step} total={TOTAL_STEPS} />

                <div className="mt-4">
                  <AnimatePresence mode="wait">
                    {step === 1 && (
                      <StepContainer key="s1">
                        <h2 className="text-[22px] font-extrabold tracking-tight text-[#2b2b2b]">
                          ¿Cómo se llama tu mascota?
                        </h2>

                        <div className="mt-4">
                          <label className="text-[12px] font-semibold text-[#6f6a60]">Nombre</label>
                          <input
                            value={petName}
                            onChange={(e) => setPetName(e.target.value)}
                            placeholder="Nombre de tu mascota"
                            className="mt-2 w-full rounded-2xl bg-white px-4 py-3 text-[14px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-[#d4ab55]"
                            disabled={disabled}
                          />
                          <div className="mt-2 text-[11px] text-[#8a8479]">
                            Tip: usá el nombre como querés que aparezca en el diseño.
                          </div>
                        </div>
                      </StepContainer>
                    )}

                    {step === 2 && (
                      <StepContainer key="s2">
                        <h2 className="text-[22px] font-extrabold tracking-tight text-[#2b2b2b]">
                          Elegí el color de tu remera
                        </h2>

                        <div className="mt-4 grid grid-cols-2 gap-3">
                          <ChoiceCard
                            title="Negra"
                            active={shirtColor === "black"}
                            onClick={() => setShirtColor("black")}
                            disabled={disabled}
                          >
                            <TshirtMini color="black" />
                          </ChoiceCard>

                          <ChoiceCard
                            title="Blanca"
                            active={shirtColor === "white"}
                            onClick={() => setShirtColor("white")}
                            disabled={disabled}
                          >
                            <TshirtMini color="white" />
                          </ChoiceCard>

                          <ChoiceCard
                            title="Gris"
                            active={shirtColor === "gray"}
                            onClick={() => setShirtColor("gray")}
                            disabled={disabled}
                          >
                            <TshirtMini color="gray" />
                          </ChoiceCard>

                          <ChoiceCard
                            title="Beige"
                            active={shirtColor === "beige"}
                            onClick={() => setShirtColor("beige")}
                            disabled={disabled}
                          >
                            <TshirtMini color="beige" />
                          </ChoiceCard>
                        </div>

                        <div className="mt-3 text-[11px] text-[#8a8479]">
                          Consejo: el negro resalta colores, el blanco resalta detalles.
                        </div>
                      </StepContainer>
                    )}

                    {step === 3 && (
                      <StepContainer key="s3">
                        <h2 className="text-[22px] font-extrabold tracking-tight text-[#2b2b2b]">
                          Seleccioná un estilo
                        </h2>

                        <div className="mt-4 grid grid-cols-2 gap-3">
                          {styles.slice(0, 4).map((s) => (
                            <StyleThumb
                              key={s.id}
                              title={s.title}
                              active={styleRef === s.id}
                              onClick={() => setStyleRef(s.id)}
                              thumb={s.thumb}
                              disabled={disabled}
                            />
                          ))}
                        </div>

                        {/* opcional: mostrar extras si existen */}
                        {styles.length > 4 && (
                          <>
                            <div className="mt-4 text-[12px] font-semibold text-[#6f6a60]">Más estilos</div>
                            <div className="mt-2 grid grid-cols-3 gap-3">
                              {styles.slice(4).map((s) => (
                                <StyleThumb
                                  key={s.id}
                                  title={s.title}
                                  small
                                  active={styleRef === s.id}
                                  onClick={() => setStyleRef(s.id)}
                                  thumb={s.thumb}
                                  disabled={disabled}
                                />
                              ))}
                            </div>
                          </>
                        )}
                      </StepContainer>
                    )}

                    {step === 4 && (
                      <StepContainer key="s4">
                        <h2 className="text-[22px] font-extrabold tracking-tight text-[#2b2b2b]">
                          Subí la mejor foto de tu mascota
                        </h2>

                        <div className="mt-3 space-y-2">
                          <ChecklistItem ok text="Buena luz" />
                          <ChecklistItem ok text="Cara visible" />
                          <ChecklistItem ok text="Sin filtros" />
                          <ChecklistItem ok text="Alta resolución" />
                        </div>

                        <div className="mt-4">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => onPickFile(e.target.files?.[0])}
                            disabled={disabled}
                          />

                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={disabled}
                            className="w-full rounded-2xl bg-white ring-1 ring-black/10 px-4 py-4 flex items-center justify-center gap-3 hover:bg-black/5 disabled:opacity-50"
                          >
                            <span className="text-xl">📷</span>
                            <span className="font-semibold text-[#2b2b2b]">
                              {file ? "Cambiar foto" : "Elegir foto"}
                            </span>
                          </button>

                          <div className="mt-3">
                            <div className="rounded-2xl bg-white ring-1 ring-black/10 overflow-hidden">
                              <div className="aspect-[4/3] bg-[#efe7d7] flex items-center justify-center">
                                {previewUrl ? (
                                  <img src={previewUrl} alt="Preview" className="h-full w-full object-cover" />
                                ) : (
                                  <div className="text-[12px] text-[#8a8479] px-6 text-center">
                                    Vista previa de la imagen
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          <AnimatePresence>
                            {errorText && (
                              <motion.div
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 6 }}
                                className="mt-3 rounded-2xl border border-red-400/40 bg-red-100 px-4 py-3 text-[12px] text-red-700"
                              >
                                {errorText}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </StepContainer>
                    )}

                    {step === 5 && (
                      <StepContainer key="s5">
                        <h2 className="text-[22px] font-extrabold tracking-tight text-[#2b2b2b]">
                          Creando tus diseños…
                        </h2>

                        <div className="mt-4 rounded-2xl bg-white ring-1 ring-black/10 p-4">
                          <div className="flex items-center gap-3">
                            <SpinnerGold />
                            <div>
                              <div className="text-[13px] font-semibold text-[#2b2b2b]">
                                {statusText || "El artista IA está concentrado ✨"}
                              </div>
                              <div className="text-[11px] text-[#8a8479]">
                                Intento {pollCount || 1} • {jobId ? `Job ${jobId}` : "iniciando…"}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 space-y-2">
                            <Bullet text="Buscando la mejor pose…" />
                            <Bullet text="Puliendo detalles…" />
                            <Bullet text="Ajustando colores para remera…" />
                          </div>

                          <div className="mt-4">
                            <div className="h-2 rounded-full bg-black/10 overflow-hidden">
                              <motion.div
                                className="h-full bg-[#d4ab55]"
                                initial={{ width: "15%" }}
                                animate={{ width: phase === "polling" ? ["15%", "60%", "35%", "75%"] : "100%" }}
                                transition={{ duration: 4, repeat: phase === "polling" ? Infinity : 0 }}
                              />
                            </div>
                          </div>
                        </div>

                        <AnimatePresence>
                          {phase === "error" && errorText && (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 6 }}
                              className="mt-3 rounded-2xl border border-red-400/40 bg-red-100 px-4 py-3 text-[12px] text-red-700"
                            >
                              {errorText}
                              <div className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setStep(4)}
                                  className="rounded-xl px-3 py-2 bg-white ring-1 ring-black/10 text-[12px] font-semibold hover:bg-black/5"
                                >
                                  Volver
                                </button>
                                <button
                                  type="button"
                                  onClick={startGeneration}
                                  className="rounded-xl px-3 py-2 bg-[#d4ab55] text-white text-[12px] font-semibold hover:opacity-95"
                                >
                                  Reintentar
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </StepContainer>
                    )}

                    {step === 6 && (
                      <StepContainer key="s6">
                        <h2 className="text-[22px] font-extrabold tracking-tight text-[#2b2b2b]">
                          Elegí tu diseño favorito
                        </h2>

                        <div className="mt-4 grid grid-cols-2 gap-3">
                          {images.slice(0, 3).map((src, idx) => {
                            const selected = selectedIndex === idx;
                            return (
                              <button
                                key={src + idx}
                                type="button"
                                onClick={() => setSelectedIndex(idx)}
                                className={[
                                  "rounded-2xl overflow-hidden ring-2 transition text-left bg-white",
                                  selected ? "ring-[#d4ab55]" : "ring-black/10 hover:ring-black/20",
                                ].join(" ")}
                              >
                                <div className="aspect-square bg-[#efe7d7]">
                                  <img src={src} alt={`Diseño ${idx + 1}`} className="h-full w-full object-cover" />
                                </div>
                                <div className="p-3 flex items-center justify-between">
                                  <div className="text-[12px] font-extrabold text-[#2b2b2b]">Opción {idx + 1}</div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] text-[#8a8479]">{selected ? "Seleccionado" : "Elegir"}</span>
                                    <span className="text-[13px]">→</span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}

                          {/* Preview grande tipo “tablet” del ejemplo */}
                          {images[0] && (
                            <div className="col-span-2 mt-1">
                              <div className="rounded-2xl bg-white ring-1 ring-black/10 overflow-hidden">
                                <div className="px-3 py-2 flex items-center justify-between">
                                  <div className="text-[12px] font-semibold text-[#6f6a60]">
                                    Preview grande
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => openLightbox(selectedIndex ?? 0)}
                                    className="text-[12px] font-extrabold text-[#d4ab55]"
                                  >
                                    Ver en grande
                                  </button>
                                </div>
                                <div className="aspect-[16/10] bg-[#efe7d7]">
                                  <img
                                    src={images[selectedIndex ?? 0]}
                                    alt="Preview grande"
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="mt-3 text-[11px] text-[#8a8479]">
                          Nombre: <span className="font-semibold text-[#2b2b2b]">{petName || "—"}</span> •
                          Remera: <span className="font-semibold text-[#2b2b2b]"> {shirtLabel(shirtColor)}</span>
                        </div>
                      </StepContainer>
                    )}

                    {step === 7 && (
                      <StepContainer key="s7">
                        <h2 className="text-[22px] font-extrabold tracking-tight text-[#2b2b2b]">
                          Seleccioná talle y corte
                        </h2>

                        <div className="mt-4 space-y-4">
                          <div>
                            <div className="text-[12px] font-semibold text-[#6f6a60]">Corte</div>
                            <div className="mt-2 grid grid-cols-2 gap-3">
                              <Pill
                                label="Regular"
                                active={cut === "regular"}
                                onClick={() => setCut("regular")}
                                disabled={disabled}
                              />
                              <Pill
                                label="Oversize"
                                active={cut === "oversize"}
                                onClick={() => setCut("oversize")}
                                disabled={disabled}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="text-[12px] font-semibold text-[#6f6a60]">Talle</div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {["S", "M", "L", "XL", "XXL"].map((s) => (
                                <Chip key={s} label={s} active={size === s} onClick={() => setSize(s)} />
                              ))}
                            </div>
                          </div>

                          <div className="rounded-2xl bg-white ring-1 ring-black/10 p-4">
                            <div className="text-[12px] font-extrabold text-[#2b2b2b]">Resumen</div>
                            <div className="mt-2 text-[12px] text-[#6f6a60] space-y-1">
                              <div>
                                Mascota: <span className="font-semibold text-[#2b2b2b]">{petName}</span>
                              </div>
                              <div>
                                Remera:{" "}
                                <span className="font-semibold text-[#2b2b2b]">
                                  {shirtLabel(shirtColor)} • {cutLabel(cut)} • {size}
                                </span>
                              </div>
                              <div>
                                Diseño:{" "}
                                <span className="font-semibold text-[#2b2b2b]">
                                  Opción #{(selectedIndex ?? 0) + 1}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={checkout}
                            disabled={selectedIndex === null || !images[selectedIndex]}
                            className="w-full rounded-2xl bg-[#d4ab55] text-white font-extrabold py-3 hover:opacity-95 disabled:opacity-50"
                          >
                            Comprar ahora
                          </button>
                        </div>
                      </StepContainer>
                    )}
                  </AnimatePresence>
                </div>

                {/* bottom nav */}
                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={goPrev}
                    disabled={step === 1 || disabled}
                    className="flex-1 rounded-2xl bg-white ring-1 ring-black/10 py-3 text-[13px] font-extrabold text-[#2b2b2b] hover:bg-black/5 disabled:opacity-50"
                  >
                    Volver
                  </button>

                  <button
                    type="button"
                    onClick={goNext}
                    disabled={!canNext || disabled}
                    className="flex-[1.2] rounded-2xl bg-[#caa24f] py-3 text-[13px] font-extrabold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {step === 4 ? "Generar diseños" : step === 7 ? "Listo" : "Continuar"}
                  </button>
                </div>

                {/* tiny footer hint */}
                <div className="mt-3 text-center text-[11px] text-[#8a8479]">
                  {disabled ? "Generando… no cierres esta pantalla." : "Simple, rápido y sin vueltas."}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lightbox */}
        <AnimatePresence>
          {lightboxOpen && images.length > 0 && (
            <motion.div
              className="fixed inset-0 z-50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-modal="true"
              role="dialog"
            >
              <button
                type="button"
                onClick={closeLightbox}
                className="absolute inset-0 bg-black/70"
                aria-label="Cerrar"
              />
              <div className="relative mx-auto flex h-full max-w-5xl items-center justify-center px-4 py-8">
                <motion.div
                  initial={{ scale: 0.96, opacity: 0, y: 10 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.98, opacity: 0, y: 10 }}
                  transition={{ duration: 0.18 }}
                  className="relative w-full overflow-hidden rounded-3xl bg-[#fdf8ee] ring-1 ring-black/10"
                >
                  <div className="flex items-center justify-between border-b border-black/10 px-4 py-3">
                    <div className="text-[12px] font-extrabold text-[#2b2b2b]">
                      Opción {lightboxIndex + 1} / {images.length}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedIndex(lightboxIndex)}
                        className="rounded-2xl px-3 py-2 text-[12px] font-extrabold bg-[#d4ab55] text-white hover:opacity-95"
                      >
                        Elegir esta
                      </button>
                      <button
                        type="button"
                        onClick={closeLightbox}
                        className="rounded-2xl px-3 py-2 text-[12px] font-extrabold bg-white ring-1 ring-black/10 hover:bg-black/5"
                      >
                        Cerrar
                      </button>
                    </div>
                  </div>

                  <div className="relative bg-[#efe7d7]">
                    <div className="flex items-center justify-center p-3 sm:p-4">
                      <img
                        src={images[lightboxIndex]}
                        alt={`Diseño ampliado ${lightboxIndex + 1}`}
                        className="max-h-[78vh] w-auto max-w-full rounded-2xl object-contain"
                        draggable={false}
                      />
                    </div>

                    {images.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={prevImage}
                          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-2xl bg-white/80 px-3 py-2 text-sm font-extrabold ring-1 ring-black/10 hover:bg-white"
                          aria-label="Anterior"
                          title="Anterior (←)"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          onClick={nextImage}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-2xl bg-white/80 px-3 py-2 text-sm font-extrabold ring-1 ring-black/10 hover:bg-white"
                          aria-label="Siguiente"
                          title="Siguiente (→)"
                        >
                          →
                        </button>
                      </>
                    )}
                  </div>

                  <div className="border-t border-black/10 px-4 py-3 text-[11px] text-[#6f6a60]">
                    Tips: ESC para cerrar • Flechas ← → para navegar
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

    
      </div>
    </div>
  );
}

/* ----------------------------- UI pieces ----------------------------- */

function StepContainer({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.995 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.995 }}
      transition={{ duration: 0.22 }}
      className="rounded-3xl bg-[#fdf8ee]"
    >
      {children}
    </motion.div>
  );
}

function ProgressBar({ step, total }) {
  const pct = Math.max(0, Math.min(100, Math.round((step / total) * 100)));
  return (
    <div className="h-2 rounded-full bg-black/10 overflow-hidden">
      <motion.div
        className="h-full bg-[#d4ab55]"
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.35 }}
      />
    </div>
  );
}

function ChoiceCard({ title, active, onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "rounded-2xl bg-white ring-2 px-3 py-3 text-left transition hover:shadow-sm disabled:opacity-50",
        active ? "ring-[#d4ab55]" : "ring-black/10 hover:ring-black/20",
      ].join(" ")}
    >
      <div className="flex items-center justify-between">
        <div className="text-[13px] font-extrabold text-[#2b2b2b]">{title}</div>
        <div className={active ? "text-[#d4ab55] font-extrabold" : "text-[#b4aea3]"}>{active ? "✓" : "○"}</div>
      </div>
      <div className="mt-2">{children}</div>
    </button>
  );
}

function StyleThumb({ title, thumb, active, onClick, disabled, small = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "rounded-2xl overflow-hidden bg-white ring-2 transition disabled:opacity-50",
        active ? "ring-[#d4ab55]" : "ring-black/10 hover:ring-black/20",
      ].join(" ")}
    >
      <div className={small ? "aspect-[4/3] bg-[#efe7d7]" : "aspect-square bg-[#efe7d7]"}>
        {thumb ? <img src={thumb} alt={title} className="h-full w-full object-cover" /> : null}
      </div>
      <div className="px-3 py-2">
        <div className="text-[12px] font-extrabold text-[#2b2b2b]">{title}</div>
      </div>
    </button>
  );
}

function ChecklistItem({ ok, text }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-white ring-1 ring-black/10 px-3 py-2">
      <span className="text-[#d4ab55]">{ok ? "✓" : "•"}</span>
      <span className="text-[12px] font-semibold text-[#2b2b2b]">{text}</span>
    </div>
  );
}

function Bullet({ text }) {
  return (
    <div className="flex items-center gap-2 text-[12px] text-[#6f6a60]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#d4ab55]" />
      <span>{text}</span>
    </div>
  );
}

function SpinnerGold() {
  return <span className="h-5 w-5 animate-spin rounded-full border-2 border-black/10 border-t-[#d4ab55]" />;
}

function TshirtMini({ color }) {
  // mini mock de remera (sin imágenes)
  const fill =
    color === "black"
      ? "#222222"
      : color === "white"
      ? "#f5f5f5"
      : color === "gray"
      ? "#b8b8b8"
      : "#e7dcc8";

  const stroke = "rgba(0,0,0,0.15)";

  return (
    <div className="flex items-center justify-center">
      <svg width="88" height="70" viewBox="0 0 110 90" fill="none">
        <path
          d="M25 20 L40 10 C45 16 50 19 55 19 C60 19 65 16 70 10 L85 20 L95 35 L82 42 L78 30 V82 H32 V30 L28 42 L15 35 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M45 18 C47 23 51 26 55 26 C59 26 63 23 65 18"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function Pill({ label, active, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "rounded-2xl py-3 text-[13px] font-extrabold ring-2 transition disabled:opacity-50",
        active ? "bg-[#d4ab55] text-white ring-[#d4ab55]" : "bg-white text-[#2b2b2b] ring-black/10 hover:ring-black/20",
      ].join(" ")}
    >
      {label}
    </button>
  );
}

function Chip({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "rounded-xl px-3 py-2 text-[12px] font-extrabold ring-2 transition",
        active ? "bg-[#d4ab55] text-white ring-[#d4ab55]" : "bg-white text-[#2b2b2b] ring-black/10 hover:ring-black/20",
      ].join(" ")}
    >
      {label}
    </button>
  );
}
