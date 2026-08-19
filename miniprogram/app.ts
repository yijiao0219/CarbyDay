import { WxLocalRepository } from './repositories/local-repository'

App<IAppOption>({
  globalData: {
    repository: new WxLocalRepository(),
  },
})
