/** Today's date in UTC. The rules never call this. They get the date from the routes. */
export const today = (): string => new Date().toISOString().slice(0, 10)
