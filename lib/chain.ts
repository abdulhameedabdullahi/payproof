import { createPublicClient, http, defineChain } from 'viem'

export const xLayer = defineChain({
  id: 196,
  name: 'X Layer',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: {
    default: { http: [process.env.XLAYER_RPC_URL ?? 'https://rpc.xlayer.tech'] },
  },
  blockExplorers: {
    default: { name: 'OKLink', url: 'https://www.oklink.com/xlayer' },
  },
})

export function makePublicClient(rpcUrl?: string) {
  return createPublicClient({
    chain: xLayer,
    transport: http(rpcUrl ?? process.env.XLAYER_RPC_URL ?? 'https://rpc.xlayer.tech'),
  })
}

export const publicClient = makePublicClient()
