/**
 * Xarita orqasidagi fon: rasm (tik, o'rtasi bo'sh) sahifa eniga cho'zilib pastga takrorlanadi —
 * scroll qilganda manzara ham suriladi. Ustida parda: kartalar va matn o'qilishi uchun.
 */
export function MapBackdrop({ src }: { src: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="map-scene absolute inset-0" style={{ backgroundImage: `url(${src})` }} />
      <div className="map-scrim absolute inset-0" />
    </div>
  );
}
