# Rewrites BiRefNet lite so it fits in a browser tab. The weights are not changed or copied:
# the small graph we ship points into the original file on Hugging Face.
#   python tools/slim-birefnet.py model_fp16.onnx vendor/birefnet/graph.onnx
import sys, onnx
from onnx import helper as h, numpy_helper as nh, shape_inference, TensorProto as T
import numpy as np
src, out = sys.argv[1:3]
m = onnx.load(src); g = m.graph
shapes = {v.name: [d.dim_value for d in v.type.tensor_type.shape.dim] for v in shape_inference.infer_shapes(m, data_prop=True).graph.value_info}
node = {n.name: n for n in g.node}; new = {}

# 1. Deformable convolutions were exported as about 70 steps that hold gigabytes. ONNX has one operator for it.
for name in [n for n in node if n.endswith('/atrous_conv/Conv')]:
    p, conv = name[:-4], node[name]; off, mod = node[p + 'offset_conv/Conv'], node[p + 'Mul']
    k = list(next(a.ints for a in conv.attribute if a.name == 'kernel_shape'))
    pads = [k[0] // 2, k[1] // 2] * 2
    new[name] = [h.make_node('DeformConv', [off.input[0], conv.input[1], off.output[0], conv.input[2] if len(conv.input) > 2 else '', mod.output[0]], [conv.output[0]], name=name, kernel_shape=k, pads=pads, strides=[1, 1], dilations=[1, 1], group=1, offset_group=1)]
# 2. Cutting the photo into patches used up to 1,024 pieces joined at once. A reshape does the same.
for i, n in ((n, node[n]) for n in ('/decoder/Concat', '/decoder/Concat_7', '/decoder/Concat_14', '/decoder/Concat_21')):
    _, c, s, _ = shapes[n.output[0]]; q = 1024 // s; assert c == 3 * q * q
    a, b = i + '/a', i + '/b'
    g.initializer.extend([nh.from_array(np.array([3, q, s, q, s], np.int64), a), nh.from_array(np.array([1, c, s, s], np.int64), b)])
    new[i] = [h.make_node('Reshape', ['/decoder/Gather_output_0', a], [i + '/r'], name=i + '/r'), h.make_node('Transpose', [i + '/r'], [i + '/t'], name=i + '/t', perm=[3, 1, 0, 2, 4]), h.make_node('Reshape', [i + '/t', b], [n.output[0]], name=i)]
nodes = [x for n in g.node for x in new.get(n.name, [n])]
# 3. Drop everything nothing reads any more.
need = {o.name for o in g.output}; keep = []
for n in reversed(nodes):
    if any(o in need for o in n.output): keep.append(n); need.update(i for i in n.input if i)
del g.node[:]; g.node.extend(reversed(keep)); ini = [i for i in g.initializer if i.name in need]; del g.initializer[:]; g.initializer.extend(ini); del g.value_info[:]
m.opset_import[0].version = 19; m.ir_version = max(m.ir_version, 9)
onnx.checker.check_model(m)
# 4. Point the big weights at their place in the original file.
raw, at, held = open(src, 'rb').read(), 0, 0
for i in g.initializer:
    if len(i.raw_data) < 1024: continue
    w = i.raw_data; o = raw.find(w); assert o >= 0, i.name; held += len(w)
    i.ClearField('raw_data'); i.data_location = T.EXTERNAL
    for k, v in (('location', 'model_fp16.onnx'), ('offset', o), ('length', len(w))): e = i.external_data.add(); e.key, e.value = k, str(v)
open(out, 'wb').write(m.SerializeToString())
print(len(new), 'rewrites,', len(keep), 'nodes,', round(m.ByteSize() / 1e6, 2), 'MB graph,', round(held / 1e6, 1), 'MB of weights left in the original')
