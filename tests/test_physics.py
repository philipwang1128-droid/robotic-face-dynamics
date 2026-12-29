import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from face_dynamics import inverse, pulses, residual, sweep
from face_dynamics.common import weights


class SimulationTests(unittest.TestCase):
    def test_transfer_and_joint_fit(self):
        magnitude, lag = sweep.response(2.0, sweep.TRUTH)
        self.assertAlmostEqual(magnitude, 0.8)
        self.assertAlmostEqual(lag / (4 * np.pi), 0.060)
        clean = sweep.response(sweep.TRAIN, sweep.TRUTH)
        estimate, _ = sweep.fit(clean)
        np.testing.assert_allclose(estimate, sweep.TRUTH, atol=1e-9)

    def test_model_misspecification(self):
        with TemporaryDirectory() as tmp:
            example = sweep.run(Path(tmp))
        np.testing.assert_allclose(example["errors"], [1.84713, 1.11831], atol=1e-4)
        self.assertLess(example["interval"][0], example["fit"][1])
        self.assertGreater(example["interval"][1], example["fit"][1])

    def test_kernel_index_and_tail(self):
        w = weights()
        np.testing.assert_allclose(w[:3], [0.1236104, 0.2135334, 0.1615057], atol=1e-7)
        self.assertTrue(0.998 < w.sum() < 1)
        self.assertEqual(weights(delay=0.05)[0], 0)
        self.assertAlmostEqual(weights(delay=0, n=1000).sum(), 1)

    def test_svd_matches_augmented_least_squares(self):
        x, y = inverse.data(42, 0.8)
        _, path, trunc = inverse.paths(x, y)
        np.testing.assert_allclose(trunc[:, -1], np.linalg.lstsq(x, y, rcond=None)[0],
                                   atol=1e-10)
        k = 140
        mat = np.vstack([x, np.sqrt(inverse.GRID[k]) * np.eye(x.shape[1])])
        fitted = np.linalg.lstsq(mat, np.r_[y, np.zeros(x.shape[1])], rcond=None)[0]
        np.testing.assert_allclose(path[:, k], fitted, atol=1e-10)

    def test_kernel_recovery(self):
        with TemporaryDirectory() as tmp:
            r = inverse.run(Path(tmp))
        self.assertEqual(r["rank"], 10)
        self.assertAlmostEqual(r["ridge"], 1)
        np.testing.assert_allclose(r["test"][:3], [0.244176, 0.043156, 0.063706], atol=1e-6)

    def test_volterra_double_sum(self):
        u = np.random.default_rng(7).normal(size=(20, 24))
        x = u @ residual.W
        q = residual.quadratic_kernel()
        np.testing.assert_allclose(q, q.T)
        np.testing.assert_allclose(np.einsum("ij,jk,ik->i", u, q, u), 0.5 * x * (u[:, 0] - x))

    def test_gradient_and_rest_anchor(self):
        rng = np.random.default_rng(12)
        p, z, y = rng.normal(size=16), rng.normal(size=(10, 2)), rng.normal(size=10)
        loss = lambda a: residual.objective(a, z, y, 0.03)
        e = 1e-6
        numerical = [(loss(p + d)[0] - loss(p - d)[0]) / (2 * e) for d in np.eye(16) * e]
        np.testing.assert_allclose(numerical, loss(p)[1], rtol=1e-6, atol=1e-7)
        self.assertEqual(residual.mlp(p, np.zeros((1, 2))).item(), 0.0)

    def test_unseen_trajectories(self):
        with TemporaryDirectory() as tmp:
            r = residual.run(Path(tmp))
        self.assertEqual(len(np.unique(r["test"].trial)), 4)
        self.assertAlmostEqual(r["rmse"][-2], 0.00989714, places=6)
        # The optimizer can follow different paths on other BLAS builds.
        self.assertTrue(0.0095 < r["rmse"][-1] < 0.0105)

    def test_linear_cancellation_and_static_nonlinearity(self):
        for gap in (0, 30, 180, 300):
            u, x, _, c = pulses.contrast(gap)
            self.assertEqual(np.max(u[1] * u[2]), 0)
            np.testing.assert_allclose(c, x[1] * x[2], atol=1e-12)
            np.testing.assert_allclose(pulses.contrast(gap, beta=0)[-1], 0, atol=1e-12)
        ratio = pulses.contrast(180)[-1].max() / pulses.contrast(30)[-1].max()
        self.assertAlmostEqual(ratio, np.exp(-150 / 60))


if __name__ == "__main__":
    unittest.main()
