import { Buffer } from 'node:buffer';
import { endianness } from 'node:os';
import BaseDataNode from './assets/base.node';

export type TypedArrayData = Readonly<{
    type: string;
    encoding: 'base64';
    data: string;
    length: number;
    byteOrder: 'LE' | 'BE';
}>;

/** A snapshot of the bytes in a typed-array view, excluding its backing buffer's other bytes. */
class TypedArrayGraphNode extends BaseDataNode {
    readonly type = 'typedarray' as const;
    readonly value: TypedArrayData;

    constructor(view: ArrayBufferView, length: number) {
        super('TypedArray');
        this.value = Object.freeze({
            type: Buffer.isBuffer(view) ? 'Buffer' : Object.prototype.toString.call(view).slice(8, -1),
            encoding: 'base64',
            data: Buffer.from(view.buffer, view.byteOffset, view.byteLength).toString('base64'),
            length,
            byteOrder: endianness()
        });
    }
}

export default TypedArrayGraphNode;
