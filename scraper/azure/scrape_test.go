package azure

import "testing"

// Prices are the ones Azure returned for a D2ads v5 (Windows, East US) on
// 2026-12-23.
func TestProcessPricingDataResultKeepsBothSavingsPlanTerms(t *testing.T) {
	instancesPricing := make(map[string]map[string]map[string]map[string]any)
	processPricingDataResult(instancesPricing, "us-east", "windows", map[string]map[string]any{
		"windows-d2adsv5-standard": {
			"perhour":                              0.195,
			"perunitoneyearsavings":                0.16266,
			"perunitthreeyearsavings":              0.13914,
			"perunitoneyearsavingshybridbenefit":   0.07066,
			"perunitthreeyearsavingshybridbenefit": 0.04714,
		},
	})

	reserved, ok := instancesPricing["d2adsv5"]["us-east"]["windows"]["reserved"].(map[string]any)
	if !ok {
		t.Fatal("expected reserved pricing for d2adsv5")
	}

	want := map[string]float64{
		"yrTerm1Savings.allUpfront":    0.16266,
		"yrTerm3Savings.allUpfront":    0.13914,
		"yrTerm1Savings.hybridbenefit": 0.07066,
		"yrTerm3Savings.hybridbenefit": 0.04714,
	}
	for key, price := range want {
		if reserved[key] != price {
			t.Errorf("%s = %v, want %v", key, reserved[key], price)
		}
	}
}

// Two source fields with the same target overwrite each other in map
// iteration order, so the published price changes from scrape to scrape.
func TestCopyKeysHaveUniqueTargets(t *testing.T) {
	for tier, keys := range COPY_KEYS {
		sources := make(map[string]string, len(keys))
		for source, target := range keys {
			if other, ok := sources[target]; ok {
				t.Errorf("%s: %q and %q are both copied to %q", tier, other, source, target)
			}
			sources[target] = source
		}
	}
}
