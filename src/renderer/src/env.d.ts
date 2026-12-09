/// <reference types="vite/client" />

import type { CreativeRoomApi } from '../../preload'

declare global {
  interface Window {
    creativeRoom: CreativeRoomApi
  }
}
