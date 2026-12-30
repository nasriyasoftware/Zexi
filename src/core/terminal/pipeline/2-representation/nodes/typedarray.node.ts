import type TypedArrayGraphNode from '../../1-graphing/nodes/typedarray.node';

class TypedArrayRepresentationNode {
    readonly type = 'typedarray' as const;
    readonly value: TypedArrayGraphNode['value'];

    constructor(value: TypedArrayGraphNode['value']) {
        this.value = value;
    }

    static from(node: TypedArrayGraphNode) {
        return new TypedArrayRepresentationNode(node.value);
    }
}

export default TypedArrayRepresentationNode;
