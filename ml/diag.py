import pandas as pd
import numpy as np
import scipy.stats

df = pd.read_excel('data/TrafficCongestion_MultiLocation_7000Rows.xlsx')
df.columns = df.columns.str.strip()

df['ci'] = 0.5*(df['Traffic Volume'].clip(0,1000)/1000) + 0.5*(1 - df['Avg Speed (km/h)'].clip(0,70)/70)
label_map = {'Low':0,'Medium':1,'High':2,'Very High':3}
df['label_num'] = df['Congestion Level'].map(label_map)

print('=== CI ranges per class (unscaled) ===')
print(df.groupby('Congestion Level')['ci'].describe().round(3))

print('\n=== Kendall tau: feature vs label ===')
for col in ['Traffic Volume', 'Avg Speed (km/h)', 'ci', 'Rain(mm)', 'Public Transport Density']:
    tau, pval = scipy.stats.kendalltau(df[col], df['label_num'])
    print(f'  {col:30s}: tau={tau:.3f}  p={pval:.2e}')

# Threshold classifier on unscaled ci
def classify(ci):
    if ci < 0.38: return 'Low'
    elif ci < 0.58: return 'Medium'
    elif ci < 0.72: return 'High'
    else: return 'Very High'
df['pred'] = df['ci'].apply(classify)
acc = (df['pred'] == df['Congestion Level']).mean()
print(f'\nThreshold rule accuracy: {acc*100:.1f}%')

# Check actual thresholds from data
print('\n=== CI quantiles per class ===')
for lbl in ['Low','Medium','High','Very High']:
    s = df[df['Congestion Level']==lbl]['ci']
    print(f'  {lbl:12s}: q10={s.quantile(0.1):.3f} q25={s.quantile(0.25):.3f} q50={s.quantile(0.5):.3f} q75={s.quantile(0.75):.3f} q90={s.quantile(0.9):.3f}')

# Check if same ci can have multiple labels
print('\n=== Label consistency check ===')
df['ci_round'] = df['ci'].round(2)
ambig = df.groupby('ci_round')['Congestion Level'].nunique()
print(f'CI values with multiple labels: {(ambig > 1).sum()} out of {len(ambig)}')
print(f'Single-label CI values: {(ambig == 1).sum()}')
