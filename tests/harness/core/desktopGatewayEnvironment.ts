// Gateway Unit tests provide synthetic credentials independently of private developer files.
// File selection and inherited-key isolation are exercised with real files in service-environment.test.ts.
export const readDesktopServiceEnvironment = () => ({
  environment: 'production' as const,
  api: 'https://desk.lindongai.cn',
  web: 'https://github.com/dlin02563-web/zhangqiling',
  appKey: process.env.NCURATOR_APP_SECRET_DESKTOP ?? ''
})
