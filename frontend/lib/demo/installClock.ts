import { SAMPLE_NOW } from '../sampleData/today'
import { shiftedDate } from './clock'

// Moves the app's clock to the demo's day, so every launch shows the same month. metro.config.js
// runs this before the app's own modules: some read today's date as they load.
const { year, month, day, hour, minute } = SAMPLE_NOW
globalThis.Date = shiftedDate(Date, new Date(year, month - 1, day, hour, minute))
