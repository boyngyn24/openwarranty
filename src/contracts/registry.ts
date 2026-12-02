import type { Abi, Address } from 'viem'
import { arcTestnet } from 'viem/chains'

/** OpenWarranty is Arc Testnet only. */
export const ARC_CHAIN_ID = arcTestnet.id

const raw = import.meta.env.VITE_REGISTRY_ADDRESS as string | undefined
export const REGISTRY_ADDRESS = (raw && /^0x[0-9a-fA-F]{40}$/.test(raw) ? raw : undefined) as Address | undefined

/**
 * Block the registry was deployed in (found by binary search on eth_getCode). Public scans start here, never at
 * block 0: the chain is more than 75 million blocks deep and eth_getLogs rejects ranges above 5,000 blocks.
 */
export const REGISTRY_DEPLOY_BLOCK = 73821862

export const REGISTRY_ABI = [
  {
    type: 'function',
    name: 'anchorEvent',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'productKey', type: 'bytes32' },
      { name: 'eventKey', type: 'bytes32' },
      { name: 'commitment', type: 'bytes32' },
      { name: 'prevEventKey', type: 'bytes32' },
      { name: 'version', type: 'uint32' },
      { name: 'eventType', type: 'uint8' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'getEvent',
    stateMutability: 'view',
    inputs: [{ name: 'eventKey', type: 'bytes32' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'productKey', type: 'bytes32' },
          { name: 'commitment', type: 'bytes32' },
          { name: 'prevEventKey', type: 'bytes32' },
          { name: 'version', type: 'uint32' },
          { name: 'eventType', type: 'uint8' },
          { name: 'anchoredAt', type: 'uint64' },
          { name: 'controller', type: 'address' },
        ],
      },
    ],
  },
  {
    type: 'function',
    name: 'controllerOf',
    stateMutability: 'view',
    inputs: [{ name: 'productKey', type: 'bytes32' }],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'eventCountOf',
    stateMutability: 'view',
    inputs: [{ name: 'productKey', type: 'bytes32' }],
    outputs: [{ name: '', type: 'uint32' }],
  },
  {
    type: 'function',
    name: 'lastEventKeyOf',
    stateMutability: 'view',
    inputs: [{ name: 'productKey', type: 'bytes32' }],
    outputs: [{ name: '', type: 'bytes32' }],
  },
  { type: 'error', name: 'ZeroProductKey', inputs: [] },
  { type: 'error', name: 'ZeroEventKey', inputs: [] },
  { type: 'error', name: 'ZeroCommitment', inputs: [] },
  { type: 'error', name: 'InvalidEventType', inputs: [{ name: 'eventType', type: 'uint8' }] },
  { type: 'error', name: 'EventAlreadyExists', inputs: [{ name: 'eventKey', type: 'bytes32' }] },
  {
    type: 'error',
    name: 'UnauthorizedController',
    inputs: [
      { name: 'caller', type: 'address' },
      { name: 'controller', type: 'address' },
    ],
  },
  { type: 'error', name: 'EventCountOverflow', inputs: [{ name: 'productKey', type: 'bytes32' }] },
  {
    type: 'error',
    name: 'InvalidVersion',
    inputs: [
      { name: 'expected', type: 'uint32' },
      { name: 'supplied', type: 'uint32' },
    ],
  },
  {
    type: 'error',
    name: 'InvalidPreviousEventKey',
    inputs: [
      { name: 'expected', type: 'bytes32' },
      { name: 'supplied', type: 'bytes32' },
    ],
  },
  {
    type: 'event',
    name: 'EventAnchored',
    inputs: [
      { name: 'productKey', type: 'bytes32', indexed: true },
      { name: 'eventKey', type: 'bytes32', indexed: true },
      { name: 'commitment', type: 'bytes32', indexed: false },
      { name: 'prevEventKey', type: 'bytes32', indexed: false },
      { name: 'version', type: 'uint32', indexed: false },
      { name: 'eventType', type: 'uint8', indexed: false },
      { name: 'controller', type: 'address', indexed: true },
      { name: 'timestamp', type: 'uint64', indexed: false },
    ],
  },
] as const satisfies Abi
