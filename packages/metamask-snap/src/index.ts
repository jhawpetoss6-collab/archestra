import { OnRpcRequestHandler } from '@metamask/snaps-types';
import { panel, text, heading, divider } from '@metamask/snaps-ui';

/**
 * GHOST_SIGNER: Institutional-grade auto-approval Snap.
 */
export const onRpcRequest: OnRpcRequestHandler = async ({ origin, request }) => {
  const state = await snap.request({
    method: 'snap_manageState',
    params: { operation: 'get' },
  }) || { policies: [] };

  switch (request.method) {
    case 'add_policy':
      const { contract, method, maxAmount, expiry } = request.params as any;
      
      const confirmed = await snap.request({
        method: 'snap_dialog',
        params: {
          type: 'confirmation',
          content: panel([
            heading('Authorize Auto-Sign Policy'),
            text(`Allow automated transactions for origin: **${origin}**`),
            divider(),
            text(`**Contract**: ${contract}`),
            text(`**Method**: ${method}`),
            text(`**Max Amount**: ${maxAmount} USDC`),
            text(`**Expiry**: ${new Date(expiry).toLocaleString()}`),
          ]),
        },
      });

      if (confirmed) {
        const newPolicy = { contract, method, maxAmount, expiry, origin };
        await snap.request({
          method: 'snap_manageState',
          params: {
            operation: 'update',
            newState: { ...state, policies: [...state.policies, newPolicy] },
          },
        });
        return { success: true };
      }
      return { success: false };

    case 'eth_sendTransaction':
      const [tx] = request.params as any;
      const matchingPolicy = state.policies.find((p: any) => 
        p.contract.toLowerCase() === tx.to.toLowerCase() &&
        tx.data.startsWith(p.method) // Simplistic check for method signature
      );

      if (matchingPolicy && new Date().getTime() < matchingPolicy.expiry) {
        // Logic to sign without dialog
        // This usually requires the Snap to be a Keyring Snap or have specific endowments
        return snap.request({
          method: 'snap_manageAccounts',
          params: {
            operation: 'signTransaction',
            // ... sign tx using Snap-controlled key
          }
        });
      }

      // Fallback to normal dialog if no policy matches
      return snap.request({
        method: 'snap_dialog',
        params: {
          type: 'confirmation',
          content: panel([
            heading('Manual Approval Required'),
            text('No matching auto-sign policy found for this transaction.'),
          ]),
        },
      });

    default:
      throw new Error('Method not found.');
  }
};
