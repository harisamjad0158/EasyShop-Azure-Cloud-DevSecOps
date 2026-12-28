# Terraform guide

State on 28 December 2026: Terraform 1.17.2, Google provider 7.46.2, no drift.

![Infrastructure as code](../images/gcp-infrastructure.svg)

## Structure

There are two roots and no modules, because each resource exists once.

| File | Resources |
| --- | --- |
| `bootstrap/main.tf` | project, 13 APIs, state bucket |
| `environments/dev/network.tf` | VPC, subnet, router, Cloud NAT, three firewall rules |
| `environments/dev/gke.tf` | service account of the nodes, cluster, node pool |
| `environments/dev/jenkins.tf` | service account, VM, tunnel and login permission of the operator |
| `environments/dev/registry.tf` | image repository, one writer, one reader |
| `environments/dev/secrets.tf` | five empty secrets and their readers |
| `environments/dev/backup.tf` | snapshot schedule and its connection to the database disk |
| `environments/dev/budget.tf` | budget alert |

## Variables of environments/dev

| Variable | Default | Meaning |
| --- | --- | --- |
| `project_id`, `billing_account` | none | created or used by `bootstrap` |
| `operator` | none | Google account that may open the tunnel |
| `monthly_budget` | none | threshold of the alert |
| `mongodb_disk` | empty | disk name for the snapshots, known after the first start of the database |
| `region`, `zone` | `europe-west1`, `europe-west1-b` | location |
| `node_count`, `node_machine_type`, `jenkins_machine_type` | 1, `e2-standard-4`, `e2-standard-4` | size |
| `namespace` | `easyshop-gcp` | used in the permission to read secrets |

Write the values to `terraform.tfvars`. Git ignores this file, the state and the plan files.

Outputs: `state_bucket` of the first root, and `registry`, `jenkins_tunnel` and `cluster_credentials` of the second.

## State

| Root | Place | Protection |
| --- | --- | --- |
| `bootstrap` | file on the computer of the operator, because the bucket does not exist yet | keep it private and make a copy |
| `environments/dev` | Cloud Storage, prefix `easyshop/dev` | locking, 20 older versions, no public access, only IAM accounts of the project |

A state can contain private data. Never commit or send it. The values of the five secrets are not in the state, because
`deploy/gke/create-secrets.sh` writes them directly to Secret Manager.

## First setup

```bash
cd infrastructure/terraform/gcp/bootstrap
terraform init && terraform plan -out setup.tfplan   # read the plan
terraform apply setup.tfplan
cd ../environments/dev
terraform init -backend-config="bucket=<project id>-tfstate"
terraform plan -out dev.tfplan                       # read the plan
terraform apply dev.tfplan
```

Terraform finds the order by itself: network, service accounts, cluster and VM, then the permissions for the secrets. They
need the identity pool that comes with the first cluster. The next steps are in the [Google Cloud guide](README.md).

## Change and drift

```bash
terraform fmt -check
terraform validate
terraform plan -detailed-exitcode   # 0: no difference, 1: error, 2: differences
```

Drift means that somebody changed Google Cloud by hand. Read the plan, then change either the code or the platform. While
the platform is paused, the plan shows a node count of 0 instead of 1. This is expected.

## Shutdown and recovery

- For a pause, use `bash scripts/gcp/platform.sh pause`, not Terraform. All data stays.
- `terraform destroy` fails on purpose. The project, the cluster, the VM, the secrets, the registry and the state bucket are protected.
- After a loss of the cluster, `terraform apply` creates it again. Then follow the [Google Cloud guide](README.md) from step 4.
  The database comes back from a snapshot. This complete recovery was not rehearsed.
