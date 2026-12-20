import { ObjectSnapshot } from '#/viewer/ObjectSnapshot';
import { observePromise } from '#/viewer/observePromise';
import { isObject } from '#/viewer/utils';

type TransferCall = {
  receiver: string;
  method: string;
  argument?: string;
  result: { value: unknown } | { error: unknown };
};

export type TransferInspection = {
  type: 'dragover' | 'drop' | 'paste';
  receiver: 'event.dataTransfer' | 'event.clipboardData';
  value: ObjectSnapshot | null;
  dataCalls: TransferCall[];
  fileCalls: TransferCall[];
};

const captureCall = (
  receiver: string,
  method: string,
  evaluate: () => unknown,
  argument?: string,
): TransferCall => {
  try {
    const value = evaluate();
    // The result may settle before its viewer mounts or its disclosure opens.
    observePromise(value);
    return { receiver, method, argument, result: { value } };
  } catch (error) {
    return { receiver, method, argument, result: { error } };
  }
};

const captureTransfer = (
  type: TransferInspection['type'],
  transfer: DataTransfer | null,
): TransferInspection => {
  const receiver = type === 'paste' ? 'event.clipboardData' : 'event.dataTransfer';
  if (!transfer) return { type, receiver, value: transfer, dataCalls: [], fileCalls: [] };

  const value = new ObjectSnapshot(transfer, (property, key) => {
    if (!isObject(property)) return property;
    if (key === 'files') return new ObjectSnapshot(property);
    if (key === 'items') {
      return new ObjectSnapshot(property, (item, index) => (
        typeof index === 'string' && /^\d+$/.test(index) && isObject(item) ? new ObjectSnapshot(item) : item
      ));
    }
    return property;
  });

  const dataCalls: TransferCall[] = [];
  const fileCalls: TransferCall[] = [];
  if (type !== 'dragover') {
    for (const format of transfer.types ?? []) {
      if (format === 'Files') continue;
      dataCalls.push(captureCall(receiver, 'getData', () => transfer.getData(format), format));
    }

    const items = transfer.items;
    for (let index = 0, length = items?.length ?? 0; index < length; index++) {
      const item = items[index];
      if (item.kind !== 'file') continue;
      const itemReceiver = `${receiver}.items[${index}]`;
      fileCalls.push(
        captureCall(itemReceiver, 'getAsFile', () => item.getAsFile()),
        captureCall(itemReceiver, 'webkitGetAsEntry?.', () => item.webkitGetAsEntry?.()),
        captureCall(itemReceiver, 'getAsFileSystemHandle?.', () => item.getAsFileSystemHandle?.()),
      );
    }
  }

  return { type, receiver, value, dataCalls, fileCalls };
};

// These are the values a dragover can expose before the drop, even when the
// browser constructs a new DataTransfer for every event.
const readDragMetadata = (transfer: DataTransfer) => {
  const { types, items } = transfer;
  const itemCount = items?.length ?? 0;
  const metadata = [transfer.dropEffect, transfer.effectAllowed, types?.length, ...(types ?? []), itemCount];
  for (let index = 0; index < itemCount; index++) {
    const { kind, type } = items[index];
    metadata.push(kind, type);
  }
  return metadata;
};

export const observeDataTransfers = (
  target: Window,
  onChange: (inspection: TransferInspection | undefined) => void,
) => {
  let frame: number | undefined;
  let dragTarget: EventTarget | null = null;
  let hoverMetadata: ReturnType<typeof readDragMetadata> | null | undefined;
  let completed: TransferInspection | undefined;

  const cancelFrame = () => {
    if (frame !== undefined) target.cancelAnimationFrame(frame);
    frame = undefined;
  };

  const resetDrag = () => {
    cancelFrame();
    dragTarget = null;
    hoverMetadata = undefined;
  };

  const finish = (type: 'drop' | 'paste', transfer: DataTransfer | null) => {
    resetDrag();
    completed = captureTransfer(type, transfer);
    onChange(completed);
  };

  const handleDragenter = (event: DragEvent) => {
    dragTarget = event.target;
  };

  const handleDragover = (event: DragEvent) => {
    event.preventDefault();
    dragTarget = event.target;
    if (frame !== undefined) return;

    const transfer = event.dataTransfer;
    const metadata = transfer ? readDragMetadata(transfer) : null;
    const previous = hoverMetadata;
    const unchanged = previous === metadata || (
      previous != null && metadata != null &&
      previous.length === metadata.length && metadata.every((value, index) => value === previous[index])
    );
    hoverMetadata = metadata;
    // Read the event-scoped object synchronously and defer only the UI update.
    const inspection = unchanged ? undefined : captureTransfer('dragover', transfer);
    frame = target.requestAnimationFrame(() => {
      frame = undefined;
      if (inspection) onChange(inspection);
    });
  };

  const handleDragend = () => {
    if (hoverMetadata === undefined) return;
    resetDrag();
    onChange(completed);
  };

  const handleDragleave = (event: DragEvent) => {
    // A dragenter on the next element precedes the dragleave on the old one.
    if (event.target === dragTarget && !event.relatedTarget) handleDragend();
  };

  const controller = new AbortController();
  const options = { signal: controller.signal };
  target.addEventListener('dragenter', handleDragenter, options);
  target.addEventListener('dragover', handleDragover, options);
  target.addEventListener('dragleave', handleDragleave, options);
  target.addEventListener('dragend', handleDragend, options);
  target.addEventListener('drop', (event) => {
    event.preventDefault();
    finish('drop', event.dataTransfer);
  }, options);
  target.addEventListener('paste', (event) => {
    event.preventDefault();
    finish('paste', event.clipboardData);
  }, options);

  return () => {
    controller.abort();
    cancelFrame();
  };
};
