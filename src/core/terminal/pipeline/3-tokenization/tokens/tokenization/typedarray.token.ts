import BaseToken from '../assets/__base.token__';
import type TypedArrayRepresentationNode from '../../../2-representation/nodes/typedarray.node';

export class TypedArrayToken extends BaseToken<'typedarray'> {
    readonly value: TypedArrayRepresentationNode['value'];

    constructor(value: TypedArrayRepresentationNode['value']) {
        super('typedarray');
        this.value = value;
    }

    static from(node: TypedArrayRepresentationNode) {
        return new TypedArrayToken(node.value);
    }
}
