#!/usr/bin/env bash
set -euo pipefail

profile="${AWS_PROFILE:-portfolio-bootstrap}"
region="${AWS_REGION:-eu-west-1}"
provider_arn="${GITHUB_OIDC_PROVIDER_ARN:-}"

if [[ -z "$provider_arn" ]]; then
  provider_arn=$(aws iam list-open-id-connect-providers \
    --profile "$profile" \
    --query "OpenIDConnectProviderList[?contains(Arn, 'token.actions.githubusercontent.com')].Arn | [0]" \
    --output text)
  [[ "$provider_arn" == "None" ]] && provider_arn=""
fi

aws cloudformation deploy \
  --profile "$profile" \
  --region "$region" \
  --stack-name pkglens-bootstrap \
  --template-file infra/aws/bootstrap.yml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides "ExistingGitHubOidcProviderArn=$provider_arn" \
  --no-fail-on-empty-changeset

aws cloudformation describe-stacks \
  --profile "$profile" \
  --region "$region" \
  --stack-name pkglens-bootstrap \
  --query 'Stacks[0].Outputs' \
  --output table
