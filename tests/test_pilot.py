"""Checks against the public recording, including a future-label leakage test."""
import csv
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from face_dynamics import pilot
from face_dynamics.common import ROOT


class RecordingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = TemporaryDirectory()
        cls.out = Path(cls.temp.name)
        cls.u, cls.y, _ = pilot.observations()
        cls.record = pilot.run(cls.out)

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_numerical_frame_order_and_duplicate_channels(self):
        self.assertEqual(self.u.shape, (320, 5))
        self.assertEqual(self.record["images"].shape, (320, 128, 128, 3))
        np.testing.assert_allclose(self.y[[210, 220, 230], 0],
                                   [113.13459268, 117.43579235, 119.37391304], atol=1e-7)

    def test_prefix_only(self):
        # No gap or future target can change outer predictions or inner selection.
        target = self.y.copy()
        target[110:] = -1e6
        a = pilot.predict(self.u, self.y, 120)
        b = pilot.predict(self.u, target, 120)
        np.testing.assert_array_equal(a, b)
        options = pilot.grids(self.u)["delay_pole"]
        left = pilot.choose(options, self.y, 120)
        right = pilot.choose(options, target, 120)
        self.assertEqual(left[1], right[1])
        np.testing.assert_array_equal(left[0], right[0])

    def test_causal_features(self):
        changed = self.u.copy()
        changed[200:] += 100
        before, after = pilot.grids(self.u), pilot.grids(changed)
        for kind, grid in before.items():
            for name, features in grid.items():
                np.testing.assert_array_equal(features[:200], after[kind][name][:200])
        with self.assertRaises(ValueError):
            pilot.lag(self.u, -1)

    def test_forward_blocks(self):
        scores = self.record["mae"]
        now, prev, history = [scores[k] for k in ("current", "previous", "three_samples")]
        np.testing.assert_allclose([now.mean(), prev.mean(), history.mean()],
                                   [0.74868175, 0.56164593, 0.54520251], atol=1e-7)
        self.assertTrue(np.all(prev < now))
        self.assertAlmostEqual(history[-1] - prev[-1], 0.13693004, places=6)
        self.assertEqual(round(100 * (1 - prev.mean() / now.mean()), 1), 25.0)

    def test_c7_intervention_in_original_units(self):
        delta = self.record["delta"]
        self.assertEqual(np.count_nonzero(delta == 0), 166)
        self.assertAlmostEqual(delta[99], 0.0)
        self.assertAlmostEqual(delta[100], 0.1563888889)
        for t in pilot.STARTS:
            x = np.hstack([pilot.lag(self.u, lag) for lag in range(3)])
            b, intercept = pilot.ridge(x, self.y, t - 10)
            b[4::5, 0] += [2, -4, 2]
            new = x[t:t+40] @ b[:, 0] + intercept[0]
            sel = slice(t - 120, t - 80)
            diff = new - self.record["pred"]["three_samples"][sel]
            np.testing.assert_allclose(diff, delta[sel], atol=1e-10)

    def test_reference_tables(self):
        for name in ("pilot_mae.csv", "model_scores.csv"):
            with (self.out / name).open() as generated, (ROOT / "results" / name).open() as ref:
                a, b = list(csv.reader(generated)), list(csv.reader(ref))
            self.assertEqual(len(a), len(b))
            self.assertEqual(a[0], b[0])
            for x, y in zip(a[1:], b[1:]):
                self.assertEqual(x[:2], y[:2])
                np.testing.assert_allclose(np.array(x[2:], float), np.array(y[2:], float),
                                           rtol=1e-6, atol=1e-7)


if __name__ == "__main__":
    unittest.main()
