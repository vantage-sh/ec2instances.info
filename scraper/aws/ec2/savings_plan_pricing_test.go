package ec2

import "testing"

// Dedicated-tenancy SKUs share the instance and platform of the shared SKU, so
// their (higher) savings plan rates must not overwrite the shared rates.
// Rates are the ap-southeast-7 g7e.12xlarge Compute Savings Plan values.
func TestApplySavingsPlanPricingIgnoresDedicatedSkus(t *testing.T) {
	const region = "ap-southeast-7"
	const term = "yrTerm3Savings.noUpfront"

	for i := 0; i < 50; i++ { // map iteration order is random; repeat to catch it
		instance := &EC2Instance{
			InstanceType: "g7e.12xlarge",
			Pricing: map[Region]map[OS]any{
				region: {"linux": &EC2PricingData{OnDemand: "14.19555", Reserved: &map[string]string{}}},
			},
		}
		sku2SkuData := map[string]ec2SkuData{
			"SHARED":    {instance: instance, platform: "linux", hasBoxUsage: true, region: region, onDemandPrice: 14.19555},
			"DEDICATED": {instance: instance, platform: "linux", hasBoxUsage: false, region: region},
		}
		spData := map[string]map[string]map[string]float64{
			region: {
				"SHARED":    {term: 6.13248},
				"DEDICATED": {term: 6.74572},
			},
		}

		applySavingsPlanPricing(spData, sku2SkuData)

		got := (*instance.Pricing[region]["linux"].(*EC2PricingData).Reserved)[term]
		if want := formatPrice(6.13248); got != want {
			t.Fatalf("iteration %d: savings plan price = %q, want %q", i, got, want)
		}
	}
}
