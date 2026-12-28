/** Order er onek photo ekta column e space diye rakha hoy */
export const photos = (s?: string | null) => (s ?? '').split(' ').filter(Boolean)
