import unittest
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'worker'))
from engine import run, check_lab

class Pipeline(unittest.TestCase):
    def test_schema(self):
        model = run({'action':'sample'})
        self.assertEqual(len(model['tables']), 6)
        self.assertEqual(model['stats']['catalog'], 6)
        self.assertEqual(model['stats']['fields'], sum(len(t['columns']) for t in model['tables']))
        self.assertNotIn('password', str(model))
        self.assertTrue(any(t['links'] for t in model['tables']))

    def test_evidence(self):
        good = run({'action':'verify','key':'code'})
        bad = run({'action':'verify','key':'id'})
        self.assertEqual(good['balance'],25)
        self.assertEqual(good['amounts'],{'A':100,'B':200})
        self.assertEqual(bad['amounts'],{'A':200,'B':100})
        self.assertTrue(good['passed'])
        self.assertFalse(bad['passed'])
        self.assertRaises(ValueError, run, {'action':'verify','key':'other'})

    def test_directory(self):
        names = run({'action':'sampleNames'})['names']
        self.assertEqual(names, ['allocations','customer_profiles','customers','order_lines','orders','payments'])
        subset = run({'action':'sample', 'tables':['orders','order_lines']})
        self.assertEqual({t['name'] for t in subset['tables']}, {'orders','order_lines'})
        self.assertRaises(ValueError,run,{'action':'sample','tables':[]})
        self.assertRaises(ValueError,run,{'action':'sample','tables':['unknown']})
        self.assertRaises(ValueError,run,{'action':'discover','schema':'pg_catalog'})
        self.assertRaises(ValueError,run,{'action':'discover','schema':'public','prefix':'a%'})

    def test_checks(self):
        self.assertEqual(check_lab(),[1,1,1])
        self.assertRaises(ValueError,run,{'action':'scan','schema':'bad;select','tables':['x']})
        self.assertRaises(ValueError,run,{'action':'catalog','data':{'tables':[{'name':'bad'}]}})

if __name__=='__main__':
    unittest.main()
