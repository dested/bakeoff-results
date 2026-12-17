"""Small search helpers."""
import itertools
from collections import defaultdict


def subset_solutions(vals, target, kmin=1, kmax=4, limit=200, node_cap=400000):
    if kmax >= 5 and len(vals) > 12:
        return mitm_solutions(vals, target, kmin, kmax, limit)
    return _dfs_solutions(vals, target, kmin, kmax, limit, node_cap)


def mitm_solutions(vals, target, kmin, kmax, limit=200, cap=600000):
    """Meet in the middle for bigger subsets (5+ items out of a long list)."""
    out = set()
    n = len(vals)
    for k in range(max(1, kmin), kmax + 1):
        if k < 5:
            for t in _dfs_solutions(vals, target, k, k, limit, 400000):
                out.add(t)
            continue
        a = k // 2
        b = k - a
        left = defaultdict(list)
        cnt = 0
        for comb in itertools.combinations(range(n), a):
            left[sum(vals[i] for i in comb)].append(comb)
            cnt += 1
            if cnt > cap:
                break
        cnt = 0
        for comb in itertools.combinations(range(n), b):
            need = target - sum(vals[i] for i in comb)
            for lc in left.get(need, ()):
                if not set(lc) & set(comb):
                    out.add(tuple(sorted(lc + comb)))
                    if len(out) >= limit:
                        return sorted(out)
            cnt += 1
            if cnt > cap:
                break
    return sorted(out)


def _dfs_solutions(vals, target, kmin=1, kmax=4, limit=200, node_cap=400000):
    """All index tuples (sorted ascending) of size kmin..kmax whose values sum to target.

    vals: list of ints. Works for mixed signs (no pruning on sign) but is fast
    for pools of up to ~150 items with kmax <= 5 because the last element is
    looked up in a dict.
    """
    n = len(vals)
    out = []
    if n == 0:
        return out
    by_val = defaultdict(list)
    for i, v in enumerate(vals):
        by_val[v].append(i)
    nodes = [0]

    def rec(start, chosen, remaining, k_left):
        if len(out) >= limit or nodes[0] > node_cap:
            return
        if k_left == 1:
            for j in by_val.get(remaining, ()):
                if j >= start:
                    out.append(tuple(chosen + [j]))
                    if len(out) >= limit:
                        return
            return
        for i in range(start, n):
            nodes[0] += 1
            chosen.append(i)
            rec(i + 1, chosen, remaining - vals[i], k_left - 1)
            chosen.pop()
            if len(out) >= limit or nodes[0] > node_cap:
                return

    for k in range(max(1, kmin), kmax + 1):
        if k > n:
            break
        rec(0, [], target, k)
    return out


def digits_transposed(a, b):
    """True if two non-negative cent amounts differ by a swap of two adjacent digits."""
    sa, sb = str(abs(a)), str(abs(b))
    if len(sa) != len(sb) or sa == sb:
        return False
    diff = [i for i in range(len(sa)) if sa[i] != sb[i]]
    if len(diff) == 2 and diff[1] == diff[0] + 1:
        i = diff[0]
        return sa[i] == sb[i + 1] and sa[i + 1] == sb[i]
    return False


def one_digit_off(a, b):
    sa, sb = str(abs(a)), str(abs(b))
    if len(sa) != len(sb) or sa == sb:
        return False
    return sum(1 for x, y in zip(sa, sb) if x != y) == 1
