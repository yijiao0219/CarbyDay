import type { CarbyDayRepository } from '../repositories/repository'

declare global {
  interface IAppOption {
    globalData: {
      repository: CarbyDayRepository
    }
  }
}

export {}
