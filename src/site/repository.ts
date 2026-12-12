export const repository = 'https://github.com/Baozixu99/OpticVault'
export const publicOrigin: string = import.meta.env.VITE_PUBLIC_URL

export const cli = (id: string) => 'npx shadcn@latest add ' + publicOrigin + '/r/' + id + '.json'
