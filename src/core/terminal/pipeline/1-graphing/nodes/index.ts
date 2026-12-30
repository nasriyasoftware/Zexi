import ArrayGraphNode from "./array.node"
import DateGraphNode from "./date.node"
import ErrorGraphNode from "./error.node"
import FunctionGraphNode from "./function.node"
import MapGraphNode from "./map.node"
import ObjectGraphNode from "./object.node"
import PrimitiveGraphNode from "./primitive.node"
import RegExpGraphNode from "./regex.node"
import SetGraphNode from "./set.node"
import TypedArrayGraphNode from "./typedarray.node"
import UnknownGraphNode from "./unknown.node"

/**
 * Registry of graph-node constructors keyed by supported source value kind.
 *
 * The graphing builder uses this map to select a node implementation for
 * arrays, dates, errors, functions, maps, objects, primitives, regular
 * expressions, sets, and unrecognized values.
 *
 * @since 1.0.0
 */
const GRAPH_NODES = {
    Array: ArrayGraphNode,
    Date: DateGraphNode,
    Error: ErrorGraphNode,
    Function: FunctionGraphNode,
    Map: MapGraphNode,
    Object: ObjectGraphNode,
    Primitive: PrimitiveGraphNode,
    RegExp: RegExpGraphNode,
    Set: SetGraphNode,
    TypedArray: TypedArrayGraphNode,
    Unknown: UnknownGraphNode
}

export default GRAPH_NODES;
