import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { appStorage } from '../../lib/storage'
import { useSettings, type City } from '../../stores/data'

// Clima real con Open-Meteo: gratis y sin clave.

export interface Weather {
  temp: number
  feels: number
  code: number
  isDay: boolean
  wind: number
  humidity: number
  daily: { date: string; max: number; min: number; code: number; rain: number }[]
  hourly: { time: string; temp: number; code: number }[]
  sunrise: string
  sunset: string
}

interface WeatherState {
  data: Weather | null
  fetchedAt: number
  error: string | null
  loading: boolean
  refresh: () => Promise<void>
}

export const useWeather = create<WeatherState>()(
  persist(
    (set) => ({
      data: null,
      fetchedAt: 0,
      error: null,
      loading: false,
      refresh: async () => {
        const city = useSettings.getState().city
        if (!city) return
        set({ loading: true, error: null })
        try {
          set({ data: await fetchWeather(city), fetchedAt: Date.now(), loading: false })
        } catch (e) {
          set({ error: (e as Error).message, loading: false })
        }
      }
    }),
    { name: 'cr:weather', storage: appStorage, partialize: (s) => ({ data: s.data, fetchedAt: s.fetchedAt }) as unknown as WeatherState }
  )
)

async function fetchWeather(c: City): Promise<Weather> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}` +
    '&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,relative_humidity_2m' +
    '&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset' +
    '&timezone=auto&forecast_days=6'
  const res = await fetch(url)
  if (!res.ok) throw new Error('No se pudo consultar el clima')
  const d = await res.json()
  const nowIso = d.current.time as string
  const startH = (d.hourly.time as string[]).findIndex((t) => t >= nowIso.slice(0, 13))
  return {
    temp: d.current.temperature_2m,
    feels: d.current.apparent_temperature,
    code: d.current.weather_code,
    isDay: d.current.is_day === 1,
    wind: d.current.wind_speed_10m,
    humidity: d.current.relative_humidity_2m,
    daily: (d.daily.time as string[]).map((date, i) => ({
      date,
      max: d.daily.temperature_2m_max[i],
      min: d.daily.temperature_2m_min[i],
      code: d.daily.weather_code[i],
      rain: d.daily.precipitation_probability_max[i] ?? 0
    })),
    hourly: (d.hourly.time as string[]).slice(Math.max(0, startH), Math.max(0, startH) + 12).map((time, i) => ({
      time,
      temp: d.hourly.temperature_2m[Math.max(0, startH) + i],
      code: d.hourly.weather_code[Math.max(0, startH) + i]
    })),
    sunrise: d.daily.sunrise[0],
    sunset: d.daily.sunset[0]
  }
}

export async function searchCity(q: string): Promise<City[]> {
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=es&name=${encodeURIComponent(q)}`)
  const d = await res.json()
  return (d.results ?? []).map((r: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }) => ({
    name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude
  }))
}

/** Códigos WMO → descripción, icono y tipo de cielo para la ventana. */
export function describe(code: number, isDay = true): { label: string; icon: string; sky: 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog' } {
  if (code === 0) return { label: 'Despejado', icon: isDay ? '☀️' : '🌙', sky: 'clear' }
  if (code <= 2) return { label: 'Parcialmente nublado', icon: isDay ? '⛅' : '☁️', sky: 'clear' }
  if (code === 3) return { label: 'Nublado', icon: '☁️', sky: 'cloudy' }
  if (code <= 48) return { label: 'Niebla', icon: '🌫️', sky: 'fog' }
  if (code <= 57) return { label: 'Llovizna', icon: '🌦️', sky: 'rain' }
  if (code <= 67) return { label: 'Lluvia', icon: '🌧️', sky: 'rain' }
  if (code <= 77) return { label: 'Nieve', icon: '🌨️', sky: 'snow' }
  if (code <= 82) return { label: 'Chubascos', icon: '🌧️', sky: 'rain' }
  if (code <= 86) return { label: 'Nevadas', icon: '❄️', sky: 'snow' }
  return { label: 'Tormenta', icon: '⛈️', sky: 'storm' }
}

/** Actualiza el clima al abrir la app y cada 30 minutos. */
export function useWeatherTicker(): void {
  const city = useSettings((s) => s.city)
  useEffect(() => {
    if (!city) return
    const st = useWeather.getState()
    if (Date.now() - st.fetchedAt > 20 * 60000) void st.refresh()
    const id = setInterval(() => void useWeather.getState().refresh(), 30 * 60000)
    return () => clearInterval(id)
  }, [city])
}
