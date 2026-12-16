import { preview } from 'vite'
export default async function startPreview() {
  const app = await preview({ preview: { host: '127.0.0.1', port: 4187, strictPort: true } })
  return async () => {
    await app.close()
  }
}
