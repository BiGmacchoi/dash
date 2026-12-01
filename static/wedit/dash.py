import numpy as np


def soft_max(x, tau):
    m = x.max(axis=-1, keepdims=True)
    return tau * (m[..., 0] / tau + np.log(np.exp((x - m) / tau).sum(axis=-1)))


def soft_min(x, tau):
    return -soft_max(-x, tau)


def body_sdf(body, points):
    n = np.asarray(body['normals'], float)
    o = np.asarray(body['offsets'], float)
    assert body.get('k', 16) == len(n) == len(o)
    n = n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-8)
    tau = np.clip(body.get('tau', 0.1), 0.01, 1.0)
    scale = body.get('scale', 1.0)
    scale = np.clip(scale if scale > 0 else 1.0, 0.1, 10.0)
    return scale * soft_max(points @ n.T - o, tau)


def node_sdf(node, tree, points):
    if 'solid' in node:
        return body_sdf(tree['solids'][node['solid']], points)
    if 'void' in node:
        return body_sdf(tree['voids'][node['void']], points)
    c = [node_sdf(child, tree, points) for child in node['children']]
    tau = np.clip(node.get('tau', 0.1), 0.01, 1.0)
    if node['op'] == 'union':
        assert len(c) >= 2
        return soft_min(np.stack(c, -1), tau)
    if node['op'] == 'intersection':
        assert len(c) >= 2
        return soft_max(np.stack(c, -1), tau)
    if node['op'] == 'difference':
        assert len(c) == 2
        return soft_max(np.stack([c[0], -c[1]], -1), tau)
    raise ValueError(node['op'])


def sdf(tree, points):
    return node_sdf(tree['tree'], tree, np.asarray(points, float))
