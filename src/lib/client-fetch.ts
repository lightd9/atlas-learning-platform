/** Keep failed or interrupted requests recoverable in client forms and lists. */
export async function fetchJson<T>(url: string, options: RequestInit = {}, fallback = 'Unable to load this information.'): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, options)
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    throw new Error(`${fallback} Check your connection and try again.`)
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new Error(typeof data?.error === 'string' ? data.error : fallback)
  }
  return data as T
}
