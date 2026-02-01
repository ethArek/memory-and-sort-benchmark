import { performance } from 'perf_hooks';

type EventItem = {
  eventTimestamp: string;
  machineId: string;
  energySource: string;
  location: {
    lat: number;
    lng: number;
  };
  engineOn: boolean;
  eventType: string;
  customProps: {
    custom: string;
  };
  operatingTime: number;
  utilizationTime: number;
  productionTime: number;
  productionWeight: number;
  additionalInfo: {
    note: string;
    batchId: string;
  };
};

type MemorySnapshot = {
  rss: number;
  heapTotal: number;
  heapUsed: number;
  external: number;
  arrayBuffers: number;
};

const DEFAULT_EVENT_COUNT = 100_000;
const BASE_CUSTOM_BYTES = 1024;
const CUSTOM_SUFFIX_WIDTH = 8;
const ENERGY_SOURCES = ['diesel', 'electric', 'hybrid', 'solar'];
const EVENT_TYPES = ['start', 'stop', 'idle', 'error', 'maintenance'];

const byteLength = (value: string): number => {
  return Buffer.byteLength(value, 'utf8');
};

const formatBytes = (value: number): string => {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = value;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
};

const snapshotMemory = (): MemorySnapshot => {
  const usage = process.memoryUsage();

  return {
    rss: usage.rss,
    heapTotal: usage.heapTotal,
    heapUsed: usage.heapUsed,
    external: usage.external,
    arrayBuffers: usage.arrayBuffers,
  };
};

const logMemory = (label: string, snapshot: MemorySnapshot): void => {
  console.log(`${label}`);
  console.log(`  rss: ${formatBytes(snapshot.rss)}`);
  console.log(`  heapTotal: ${formatBytes(snapshot.heapTotal)}`);
  console.log(`  heapUsed: ${formatBytes(snapshot.heapUsed)}`);
  console.log(`  external: ${formatBytes(snapshot.external)}`);
  console.log(`  arrayBuffers: ${formatBytes(snapshot.arrayBuffers)}`);
};

const buildCustomPayload = (index: number, customBytes: number): string => {
  if (customBytes < CUSTOM_SUFFIX_WIDTH) {
    throw new Error('Custom payload size too small for suffix.');
  }
  const suffix = index.toString().padStart(CUSTOM_SUFFIX_WIDTH, '0');
  const buffer = Buffer.alloc(customBytes, 120);
  const suffixBuffer = Buffer.from(suffix, 'utf8');
  const suffixStart = customBytes - suffixBuffer.length;
  suffixBuffer.copy(buffer, suffixStart);
  const payload = buffer.toString('utf8');

  return payload;
};

const shuffle = <T>(items: T[]): void => {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const temp = items[index];
    items[index] = items[swapIndex];
    items[swapIndex] = temp;
  }
};

const createItems = (eventCount: number, customBytes: number): EventItem[] => {
  const items: EventItem[] = [];
  const now = Date.now();
  const range = 1000 * 60 * 60 * 24 * 365;
  for (let index = 0; index < eventCount; index += 1) {
    const randomOffset = Math.floor(Math.random() * range);
    const custom = buildCustomPayload(index + 1, customBytes);
    const lat = (Math.random() * 180) - 90;
    const lng = (Math.random() * 360) - 180;
    const energySource = ENERGY_SOURCES[index % ENERGY_SOURCES.length];
    const eventType = EVENT_TYPES[Math.floor(Math.random() * EVENT_TYPES.length)];
    items.push({
      eventTimestamp: new Date(now - randomOffset).toISOString(),
      machineId: `MC-${(index + 1).toString().padStart(6, '0')}`,
      energySource,
      location: {
        lat,
        lng,
      },
      engineOn: Math.random() >= 0.5,
      eventType,
      customProps: {
        custom,
      },
      operatingTime: Math.floor(Math.random() * 10_000),
      utilizationTime: Math.floor(Math.random() * 10_000),
      productionTime: Math.floor(Math.random() * 10_000),
      productionWeight: Math.round(Math.random() * 5_000) / 10,
      additionalInfo: {
        note: `batch-${(index + 1).toString().padStart(6, '0')}`,
        batchId: `B-${Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0')}`,
      },
    });
  }
  shuffle(items);

  return items;
};

const sortItems = (items: EventItem[]): void => {
  items.sort((left, right) => {
    if (left.eventTimestamp < right.eventTimestamp) {
      return -1;
    }
    if (left.eventTimestamp > right.eventTimestamp) {
      return 1;
    }

    return 0;
  });
};

const parseAdditionalKbArg = (args: string[]): number => {
  const flag = '--additional-kb-per-event';
  const prefix = `${flag}=`;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    let rawValue: string | undefined;
    if (arg === flag) {
      rawValue = args[index + 1];
    } else if (arg.startsWith(prefix)) {
      rawValue = arg.slice(prefix.length);
    }
    if (rawValue !== undefined) {
      const parsed = Number(rawValue);
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new Error(`Invalid additional KB per event: ${rawValue}`);
      }
      return Math.floor(parsed);
    }
  }

  return 0;
};

const parseEventCountArg = (args: string[]): number => {
  const flag = '--number-of-events';
  const prefix = `${flag}=`;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    let rawValue: string | undefined;
    if (arg === flag) {
      rawValue = args[index + 1];
    } else if (arg.startsWith(prefix)) {
      rawValue = arg.slice(prefix.length);
    }
    if (rawValue !== undefined) {
      const parsed = Number(rawValue);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error(`Invalid number of events: ${rawValue}`);
      }
      return Math.floor(parsed);
    }
  }

  return DEFAULT_EVENT_COUNT;
};

const main = (): void => {
  const args = process.argv.slice(2);
  const additionalKb = parseAdditionalKbArg(args);
  const eventCount = parseEventCountArg(args);
  const customBytes = BASE_CUSTOM_BYTES + (additionalKb * 1024);
  const totalStart = performance.now();
  console.log(`Preparing ${eventCount.toLocaleString('en-US')} objects of ~${customBytes} bytes each.`);
  console.log(`Node version: ${process.version}`);
  if (eventCount !== DEFAULT_EVENT_COUNT) {
    console.log(`Custom event count: ${eventCount.toLocaleString('en-US')}.`);
  }
  if (additionalKb > 0) {
    console.log(`Additional size per event: ${additionalKb} KB.`);
  }
  if (typeof global.gc === 'function') {
    global.gc();
  }
  const startMemory = snapshotMemory();
  logMemory('Memory before allocation:', startMemory);
  const createStart = performance.now();
  const items = createItems(eventCount, customBytes);
  const createEnd = performance.now();
  const afterCreateMemory = snapshotMemory();
  console.log(`Created ${items.length.toLocaleString('en-US')} items in ${(createEnd - createStart).toFixed(2)} ms.`);
  console.log(`Custom payload size: ${byteLength(items[0].customProps.custom)} bytes.`);
  logMemory('Memory after allocation:', afterCreateMemory);
  const createHeapDelta = afterCreateMemory.heapUsed - startMemory.heapUsed;
  const approxHeapPerEvent = createHeapDelta / eventCount;
  console.log(
    `Approx heap per event (post-allocation): ${formatBytes(approxHeapPerEvent)} (${Math.round(approxHeapPerEvent).toLocaleString('en-US')} B).`,
  );
  if (typeof global.gc === 'function') {
    global.gc();
  }
  const beforeSortMemory = snapshotMemory();
  logMemory('Memory before sort:', beforeSortMemory);
  const sortStart = performance.now();
  sortItems(items);
  const sortEnd = performance.now();
  const afterSortMemory = snapshotMemory();
  const totalEnd = performance.now();
  console.log(`Sorted in ${(sortEnd - sortStart).toFixed(2)} ms (ascending by eventTimestamp).`);
  logMemory('Memory after sort:', afterSortMemory);
  const deltaHeap = afterSortMemory.heapUsed - startMemory.heapUsed;
  const deltaRss = afterSortMemory.rss - startMemory.rss;
  console.log('Memory delta vs. start:');
  console.log(`  heapUsed: ${formatBytes(deltaHeap)}`);
  console.log(`  rss: ${formatBytes(deltaRss)}`);
  console.log(`Total elapsed: ${(totalEnd - totalStart).toFixed(2)} ms.`);
};

main();
