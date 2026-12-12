/**
 * Xarita orqasidagi fon: fan rasmi (tik, o'rtasi bo'sh) sahifa eniga cho'zilib pastga takrorlanadi —
 * scroll qilganda manzara ham suriladi. Rasm bo'lmasa — fan rangida rel'yef chiziqlari.
 */
export function MapBackdrop({ src }: { src: string | null }) {
  return (
    <div aria-hidden className="map-backdrop pointer-events-none absolute inset-0 -z-10">
      {src ? (
        <>
          <div className="map-scene absolute inset-0" style={{ backgroundImage: `url(${src})` }} />
          <div className="map-scrim absolute inset-0" />
        </>
      ) : (
        <div className="map-contours absolute inset-0" />
      )}
    </div>
  );
}
