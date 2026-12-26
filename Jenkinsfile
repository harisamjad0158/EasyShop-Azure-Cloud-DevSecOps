pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        timestamps()
        ansiColor('xterm')
        timeout(time: 90, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '15'))
    }

    parameters {
        booleanParam(
            name: 'PUBLISH_TO_ACR',
            defaultValue: false,
            description: 'Publish verified images to Azure Container Registry'
        )
    }

    environment {
        ACR_NAME = 'acreasyshop1d6f00be6344'
        ACR_LOGIN = 'acreasyshop1d6f00be6344.azurecr.io'
        IMAGE_REPOSITORY = 'easyshop-cloud/app'
        NODE_IMAGE = 'node:24.24.0-trixie-slim'
        NEXT_TELEMETRY_DISABLED = '1'
    }

    stages {

        stage('Cleanup Workspace') {
            steps {
                cleanWs()
            }
        }

        stage('Clone Repository') {
            steps {
                checkout scm

                script {
                    env.GIT_SHA = sh(
                        script: 'git rev-parse HEAD',
                        returnStdout: true
                    ).trim()

                    env.IMAGE_TAG =
                        "${env.GIT_SHA.take(12)}-${env.BUILD_NUMBER}"

                    env.APP_IMAGE =
                        "${env.ACR_LOGIN}/${env.IMAGE_REPOSITORY}:${env.IMAGE_TAG}"
                }

                sh '''
                    set -eu
                    mkdir -p reports/ci
                    git rev-parse HEAD > reports/ci/git-commit.txt
                '''
            }
        }

        stage('Environment Verification') {
            steps {
                sh '''
                    set -eu

                    git --version
                    docker version
                    az version
                    gitleaks version
                    sonar-scanner --version

                    mkdir -p reports/ci

                    printf '{}\\n' > reports/ci/trivy-config.yaml

                    trivy \
                        --config "$WORKSPACE/reports/ci/trivy-config.yaml" \
                        --version

                    docker pull "$NODE_IMAGE"

                    docker run --rm "$NODE_IMAGE" node --version
                    docker run --rm "$NODE_IMAGE" npm --version

                    df -h .
                    docker system df
                '''
            }
        }

        stage('Secret Scanning') {
            steps {
                sh '''
                    set -eu

                    gitleaks git \
                        --redact \
                        --report-format json \
                        --report-path reports/ci/gitleaks.json \
                        .
                '''
            }
        }

        stage('Build Docker Images') {
            stages {

                stage('Build Main App Image') {
                    steps {
                        sh '''
                            set -eu

                            docker build \
                                --pull \
                                --target runtime \
                                --label "org.opencontainers.image.revision=$GIT_SHA" \
                                --tag "$APP_IMAGE" \
                                .

                            docker image inspect "$APP_IMAGE" \
                                > reports/ci/image-inspect.json

                            docker run --rm \
                                --entrypoint /nodejs/bin/node \
                                "$APP_IMAGE" \
                                --version
                        '''
                    }
                }

                stage('Build Migration Image') {
                    steps {
                        sh '''
                            set -eu

                            echo "Reusing the application image for migration."

                            docker run --rm \
                                --network none \
                                --entrypoint /nodejs/bin/node \
                                "$APP_IMAGE" \
                                -e "require('node:module').stripTypeScriptTypes(require('node:fs').readFileSync('/app/scripts/migrate-data.ts', 'utf8'))"

                            docker run --rm \
                                --network none \
                                --entrypoint /nodejs/bin/node \
                                "$APP_IMAGE" \
                                -e "require('node:fs').accessSync('/app/.db/db.json')"

                            printf '%s\\n' "$APP_IMAGE" \
                                > reports/ci/migration-image.txt
                        '''
                    }
                }
            }
        }

        stage('Run Unit Tests') {
            steps {
                sh '''
                    set -eu

                    # Rootless Docker maps container root to the unprivileged
                    # Jenkins user; any other id cannot write the workspace.
                    RUN_AS="$(id -u):$(id -g)"
                    if docker info --format '{{.SecurityOptions}}' |
                        grep -q name=rootless; then
                        RUN_AS=0:0
                    fi

                    docker run --rm \
                        --user "$RUN_AS" \
                        --cpus 3 \
                        --memory 6g \
                        --env HOME=/tmp \
                        --env CI=true \
                        --env NEXT_TELEMETRY_DISABLED=1 \
                        --volume "$WORKSPACE:/app" \
                        --workdir /app \
                        "$NODE_IMAGE" \
                        sh -ec '
                            npm ci --no-audit --no-fund
                            npm run lint
                            npm run typecheck
                            npm test -- \
                                --coverage \
                                --reporter=default \
                                --reporter=junit \
                                --outputFile=reports/ci/unit-tests.xml
                        '

                    test -s coverage/lcov.info
                    mkdir -p reports/ci/coverage
                    cp coverage/lcov.info coverage/coverage-summary.json \
                        reports/ci/coverage/
                '''
            }

            post {
                always {
                    junit(
                        testResults: 'reports/ci/unit-tests.xml',
                        allowEmptyResults: false
                    )
                }
            }
        }

        stage('SonarQube Analysis') {
            steps {
                withSonarQubeEnv('SonarQube') {
                    sh '''
                        set -eu

                        sonar-scanner \
                            -Dsonar.scm.revision="$GIT_SHA" \
                            -Dsonar.buildString="$BUILD_NUMBER"
                    '''
                }
            }
        }

        stage('SonarQube Quality Gate') {
            steps {
                // SonarQube has no webhook to Jenkins, because it refuses
                // loopback targets. Wait for the report here, so that
                // waitForQualityGate finds a finished task.
                withSonarQubeEnv('SonarQube') {
                    sh 'bash scripts/ci/sonar-report.sh reports/ci'
                }

                timeout(time: 5, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('Security Scan with Trivy') {
            steps {
                sh '''
                    set -eu

                    CONFIG="$WORKSPACE/reports/ci/trivy-config.yaml"

                    trivy --config "$CONFIG" image \
                        --scanners vuln,secret \
                        --severity HIGH,CRITICAL \
                        --format json \
                        --output reports/ci/trivy-image.json \
                        --exit-code 1 \
                        "$APP_IMAGE"
                '''
            }
        }

        stage('Generate SBOM') {
            steps {
                sh '''
                    set -eu

                    trivy \
                        --config "$WORKSPACE/reports/ci/trivy-config.yaml" \
                        image \
                        --format cyclonedx \
                        --output reports/ci/sbom.cdx.json \
                        "$APP_IMAGE"
                '''
            }
        }

        stage('Publication Approval') {
            when {
                expression { params.PUBLISH_TO_ACR }
            }

            steps {
                input(
                    message: 'Publish the verified image to Azure Container Registry?',
                    ok: 'Approve publication'
                )
            }
        }

        stage('Push Docker Images') {
            when {
                expression { params.PUBLISH_TO_ACR }
            }

            stages {

                stage('Push Main App Image') {
                    steps {
                        sh '''
                            set -eu
                            set +x

                            umask 077

                            export AZURE_CONFIG_DIR="$(mktemp -d)"
                            export DOCKER_CONFIG="$(mktemp -d)"

                            trap 'rm -rf "$AZURE_CONFIG_DIR" "$DOCKER_CONFIG"' EXIT

                            az login \
                                --identity \
                                --client-id f5a772cd-aa7f-4238-a016-f74dfa61faa4 \
                                --output none

                            TOKEN="$(az acr login \
                                --name "$ACR_NAME" \
                                --expose-token \
                                --query accessToken \
                                --output tsv)"

                            test -n "$TOKEN"

                            printf '%s' "$TOKEN" |
                                docker login "$ACR_LOGIN" \
                                    --username 00000000-0000-0000-0000-000000000000 \
                                    --password-stdin

                            unset TOKEN

                            docker push "$APP_IMAGE"

                            DIGEST="$(az acr repository show \
                                --name "$ACR_NAME" \
                                --image "$IMAGE_REPOSITORY:$IMAGE_TAG" \
                                --query digest \
                                --output tsv)"

                            case "$DIGEST" in
                                sha256:*) ;;
                                *) exit 1 ;;
                            esac

                            printf '%s/%s@%s\\n' \
                                "$ACR_LOGIN" \
                                "$IMAGE_REPOSITORY" \
                                "$DIGEST" \
                                > reports/ci/published-image.txt
                        '''
                    }
                }

                stage('Push Migration Image') {
                    steps {
                        sh '''
                            set -eu

                            test -s reports/ci/published-image.txt

                            cp reports/ci/published-image.txt \
                                reports/ci/published-migration-image.txt

                            echo "Migration uses the same published digest."
                        '''
                    }
                }
            }
        }

        stage('Update Kubernetes Manifests') {
            when {
                expression { params.PUBLISH_TO_ACR }
            }

            steps {
                sh '''
                    set -eu

                    test -s reports/ci/published-image.txt

                    echo "Preparing deployment image contract."

                    cp reports/ci/published-image.txt \
                        reports/ci/gitops-image-contract.txt

                    echo "No live manifest changes or deployment performed."
                    echo "GitOps reconciliation requires a later approved stage."
                '''
            }
        }
    }

    post {
        always {
            archiveArtifacts(
                artifacts: 'reports/ci/**',
                allowEmptyArchive: true,
                fingerprint: true
            )
        }

        success {
            echo 'Configured CI quality and security gates passed.'
        }

        failure {
            echo 'Pipeline failed. Review the failing stage and reports.'
        }
    }
}
