// proxymise doesn't include type declarations
declare module 'proxymise' {
  const proxymise: <T extends object>(target: T) => any
  export default proxymise
}
