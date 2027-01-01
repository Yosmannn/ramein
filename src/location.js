// Posisi HP, dibulatkan sekitar 100 meter. Tidak pernah dikirim ke server Ramein.
export const findMe = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) { reject(new Error('unavailable')); return }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve([coords.latitude, coords.longitude].map((value) => Number(value.toFixed(3)))),
    (error) => reject(new Error(error.code === 1 ? 'denied' : 'unavailable')),
    { timeout: 15000, maximumAge: 300000 },
  )
})
