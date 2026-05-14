/**
 * @module client/index
 * @description Barrel re-export for the client layer.
 */

export { PulseerClient } from './PulseerClient.js';
export { HorizonProvider } from './HorizonProvider.js';
export { SorobanRpcProvider } from './SorobanRpcProvider.js';
export { AccountMonitor } from './AccountMonitor.js';
export { ContractMonitor } from './ContractMonitor.js';
export { EventMonitor } from './EventMonitor.js';
export { HealthMonitor } from './HealthMonitor.js';
export { SyncService } from './SyncService.js';
export { AlertService } from './AlertService.js';

export type { HorizonProviderOptions } from './HorizonProvider.js';
export type { SorobanRpcProviderOptions, GetEventsParams } from './SorobanRpcProvider.js';
export type { AccountEventHandler, AccountMonitorOptions } from './AccountMonitor.js';
export type { ContractEventHandler, ContractMonitorOptions } from './ContractMonitor.js';
export type { GenericEventHandler, EventMonitorConfig, EventMonitorOptions } from './EventMonitor.js';
export type { HealthReportHandler, HealthMonitorOptions } from './HealthMonitor.js';
export type { SyncServiceOptions } from './SyncService.js';
export type { AlertHandler, AlertServiceOptions } from './AlertService.js';
